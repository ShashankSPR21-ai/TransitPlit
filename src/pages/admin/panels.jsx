import { useCallback, useEffect, useState } from "react";
import { Empty, ErrorState, Modal, PageHeader, Spinner, Status } from "../../components/ui";
import { useToast } from "../../context/toast";
import { useLive } from "../../hooks/useLive";
import { adminDoc, cancelRide, decideVerification, deleteReview, listQuery, loadStats, setAccountDisabled, updateReport } from "../../services/admin";
import { rideStatus } from "../../utils/booking";
import { dateTime, money, toDate } from "../../utils/format";
import { errorMessage } from "../../utils/errors";

const useList = (name) => useLive(`admin:${name}`, () => listQuery(name));
const newest = (field) => (a, b) => (toDate(b[field]) || 0) - (toDate(a[field]) || 0);

function useAction() {
  const toast = useToast();
  return (promise, ok = "Done.") => promise.then(() => toast(ok), (e) => toast(errorMessage(e), "error"));
}

/** Search box + status filter + loading/error/empty handling shared by every list. */
function Listing({ title, source, items, filters, search, render }) {
  const [term, setTerm] = useState("");
  const [filter, setFilter] = useState("all");
  const shown = items.filter((i) => (filter === "all" || filters.of(i) === filter) && search(i).toLowerCase().includes(term.toLowerCase()));
  return (
    <>
      <PageHeader title={title} subtitle={`${shown.length} shown (latest 500 records max)`} />
      <div className="row wrap">
        <input type="search" aria-label="Search" placeholder="Search…" value={term} onChange={(e) => setTerm(e.target.value)} />
        {filters && <select aria-label="Filter" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="all">All</option>{filters.options.map((o) => <option key={o} value={o}>{o.replace(/_/g, " ")}</option>)}</select>}
      </div>
      {source.loading ? <Spinner /> : source.error ? <ErrorState message={errorMessage(source.error)} /> : shown.length === 0 ? <Empty title="Nothing to show" /> : shown.map(render)}
    </>
  );
}

export function Overview() {
  const [state, setState] = useState({ loading: true });
  const load = useCallback(() => loadStats().then((stats) => setState({ stats }), (error) => setState({ error })), []);
  useEffect(() => { load(); }, [load]);
  return (
    <>
      <PageHeader title="Overview" actions={<button type="button" className="btn btn-outline" onClick={load}>Refresh</button>} />
      {state.loading ? <Spinner /> : state.error ? <ErrorState message={errorMessage(state.error)} onRetry={load} />
        : <div className="stats">{state.stats.map(([label, value]) => <div key={label} className="card stat"><strong>{value}</strong><span>{label}</span></div>)}</div>}
    </>
  );
}

function UserDetail({ user, onClose }) {
  const pub = useLive(`admin:pub:${user.id}`, () => adminDoc("publicProfiles", user.id));
  return (
    <Modal title={user.name || "User"} onClose={onClose}>
      <dl className="kv">
        <dt>Email</dt><dd>{user.email}</dd><dt>Phone</dt><dd>{user.phone || "—"}</dd><dt>Type</dt><dd>{user.role || "general"}</dd>
        <dt>Joined</dt><dd>{dateTime(user.createdAt) || "—"}</dd><dt>Verification</dt><dd><Status value={pub.data?.verificationStatus || "not_submitted"} /></dd>
        <dt>User ID</dt><dd className="mono">{user.id}</dd>
      </dl>
    </Modal>
  );
}

export function Users() {
  const users = useList("users");
  const statuses = useList("accountStatus");
  const act = useAction();
  const [detail, setDetail] = useState(null);
  const disabled = new Set((statuses.data || []).filter((s) => s.disabled).map((s) => s.id));
  return (
    <>
      <Listing title="Users" source={users} items={users.data || []} search={(u) => `${u.name} ${u.email} ${u.phone}`}
        filters={{ options: ["student", "general", "disabled"], of: (u) => (disabled.has(u.id) ? "disabled" : u.role || "general") }}
        render={(u) => (
          <div key={u.id} className="card list-row">
            <span><strong>{u.name}</strong><br /><small>{u.email}</small></span>
            <Status value={disabled.has(u.id) ? "cancelled" : "open"} />
            <span className="row">
              <button type="button" className="btn btn-outline" onClick={() => setDetail(u)}>Details</button>
              <button type="button" className={`btn ${disabled.has(u.id) ? "btn-success" : "btn-danger"}`} onClick={() => {
                const off = !disabled.has(u.id);
                const note = window.prompt(off ? "Reason for disabling this account:" : "Note for re-enabling:");
                if (note !== null) act(setAccountDisabled(u.id, off, note));
              }}>{disabled.has(u.id) ? "Enable" : "Disable"}</button>
            </span>
          </div>
        )} />
      {detail && <UserDetail user={detail} onClose={() => setDetail(null)} />}
    </>
  );
}

export function Verifications() {
  const source = useList("verifications");
  const act = useAction();
  const decide = (v, status) => { const note = window.prompt(`Note for the user (${status}):`, ""); if (note !== null) act(decideVerification(v.id, status, note)); };
  return (
    <Listing title="Verification requests" source={source} items={[...(source.data || [])].sort(newest("submittedAt"))} search={(v) => `${v.institution} ${v.institutionEmail} ${v.uid}`}
      filters={{ options: ["pending", "verified", "rejected"], of: (v) => v.status }}
      render={(v) => (
        <div key={v.id} className="card list-row">
          <span><strong>{v.institution}</strong> ({v.type})<br /><small>{v.institutionEmail} · {dateTime(v.submittedAt)}</small></span>
          <Status value={v.status} />
          <span className="row">
            {v.status !== "verified" && <button type="button" className="btn btn-success" onClick={() => decide(v, "verified")}>Approve</button>}
            {v.status !== "rejected" && <button type="button" className="btn btn-outline" onClick={() => decide(v, "rejected")}>Reject</button>}
          </span>
        </div>
      )} />
  );
}

export function Rides() {
  const source = useList("rides");
  const act = useAction();
  const [detail, setDetail] = useState(null);
  return (
    <>
      <Listing title="Rides" source={source} items={[...(source.data || [])].sort(newest("createdAt"))} search={(r) => `${r.pickupHub} ${r.dropHub} ${r.hostName} ${r.id}`}
        filters={{ options: ["open", "started", "completed", "cancelled"], of: rideStatus }}
        render={(r) => (
          <div key={r.id} className="card list-row">
            <span><strong>{r.pickupHub} → {r.dropHub}</strong><br /><small>{r.hostName} · {dateTime(r.departureAt) || r.departureWindow}</small></span>
            <Status value={rideStatus(r)} />
            <span className="row">
              <button type="button" className="btn btn-outline" onClick={() => setDetail(r)}>Details</button>
              {["open", "started"].includes(rideStatus(r)) && <button type="button" className="btn btn-danger" onClick={() => { const note = window.prompt("Reason for cancelling this ride:"); if (note) act(cancelRide(r.id, note)); }}>Cancel</button>}
            </span>
          </div>
        )} />
      {detail && <Modal title="Ride details" onClose={() => setDetail(null)}>
        <dl className="kv">
          <dt>Ride ID</dt><dd className="mono">{detail.id}</dd><dt>Host</dt><dd>{detail.hostName} <span className="mono">{detail.hostUid}</span></dd>
          <dt>Pickup</dt><dd>{detail.pickupAddress}</dd><dt>Destination</dt><dd>{detail.dropAddress}</dd>
          <dt>Seats</dt><dd>{detail.riders?.length}/{detail.maxSeats} · {detail.pendingRequests?.length || 0} pending</dd>
          <dt>Fare</dt><dd>{money(detail.finalFare ?? detail.quotedFare)}</dd><dt>Vehicle</dt><dd>{detail.vehicle || "—"}</dd><dt>Notes</dt><dd>{detail.notes || "—"}</dd>
        </dl>
      </Modal>}
    </>
  );
}

export function Reports() {
  const source = useList("reports");
  const act = useAction();
  const change = (r, status) => { const note = window.prompt("Note (visible to the reporter):", r.adminNote || ""); if (note !== null) act(updateReport(r.id, status, note)); };
  return (
    <Listing title="Safety reports" source={source} items={[...(source.data || [])].sort(newest("createdAt"))} search={(r) => `${r.reason} ${r.details} ${r.targetId}`}
      filters={{ options: ["open", "reviewing", "resolved", "dismissed"], of: (r) => r.status }}
      render={(r) => (
        <div key={r.id} className="card stack">
          <div className="row between"><strong>{r.reason} · {r.targetType}</strong><Status value={r.status} /></div>
          <span>{r.details}</span>
          <small className="mono">target {r.targetId} · ride {r.rideId || "—"} · by {r.reporterId} · {dateTime(r.createdAt)}</small>
          <div className="row wrap">
            {["reviewing", "resolved", "dismissed"].filter((s) => s !== r.status).map((s) => <button type="button" key={s} className="btn btn-outline" onClick={() => change(r, s)}>Mark {s}</button>)}
            {r.targetType === "review" && <button type="button" className="btn btn-danger" onClick={() => window.confirm("Delete the reported review?") && act(deleteReview(r.targetId, r.reason), "Review deleted.")}>Delete review</button>}
          </div>
        </div>
      )} />
  );
}

export function Logs() {
  const source = useList("adminLogs");
  return (
    <Listing title="Audit log" source={source} items={[...(source.data || [])].sort(newest("createdAt"))} search={(l) => `${l.action} ${l.targetId} ${l.note}`}
      render={(l) => <div key={l.id} className="card"><strong>{l.action.replace(/_/g, " ")}</strong> · <span className="mono">{l.targetId}</span><br /><small>{dateTime(l.createdAt)} · admin {l.adminId.slice(0, 8)} · {l.note}</small></div>} />
  );
}
