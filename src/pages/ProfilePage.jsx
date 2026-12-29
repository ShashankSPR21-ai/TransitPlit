import { useState } from "react";
import { Link } from "react-router-dom";
import { Camera, LogOut, Repeat, Save, Share2 } from "lucide-react";
import ReportDialog from "../components/ReportDialog";
import { Avatar, Field, PageHeader, Stars, Verification } from "../components/ui";
import { useAuth } from "../context/auth";
import { useToast } from "../context/toast";
import { useLive } from "../hooks/useLive";
import { hostedRidesQuery, joinedRidesQuery } from "../services/rides";
import { reviewsForQuery } from "../services/social";
import { saveProfile, submitVerification, verificationRef } from "../services/users";
import { commuteInsights } from "../utils/insights";
import { toAvatarDataUrl } from "../utils/image";
import { isValidPhone, isValidUpi } from "../utils/validation";
import { money, dateTime } from "../utils/format";
import { errorMessage } from "../utils/errors";
import { shareText } from "../utils/share";

function VerificationCard({ uid, status, userType }) {
  const toast = useToast();
  const record = useLive(`verification:${uid}`, () => verificationRef(uid));
  const [form, setForm] = useState({ type: userType === "student" ? "college" : "workplace", institution: "", institutionEmail: "" });
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { await submitVerification(uid, form); toast("Submitted for review."); }
    catch (err) { toast(errorMessage(err), "error"); }
    finally { setBusy(false); }
  };
  return (
    <section className="card stack">
      <div className="row between"><h2>Identity verification</h2><Verification status={status} /></div>
      {record.data?.note && <span className="muted">Reviewer note: {record.data.note}</span>}
      {["not_submitted", "rejected", undefined].includes(status) && (
        <form className="stack" onSubmit={submit}>
          <Field label="Verify as"><select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}><option value="college">College student / staff</option><option value="workplace">Workplace</option></select></Field>
          <Field label="College or organisation"><input required maxLength={120} value={form.institution} onChange={(e) => setForm({ ...form, institution: e.target.value })} /></Field>
          <Field label="Official email there" hint="An admin checks this. Do not enter government ID numbers."><input type="email" required maxLength={120} value={form.institutionEmail} onChange={(e) => setForm({ ...form, institutionEmail: e.target.value })} /></Field>
          <button className="btn btn-outline" disabled={busy}>Request verification</button>
        </form>
      )}
    </section>
  );
}

export default function ProfilePage() {
  const { user, userProfile, publicProfile, displayName, logout } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState(() => ({
    name: displayName, phone: userProfile.phone || "", upiId: userProfile.upiId || "", sharePhone: userProfile.sharePhone ?? true,
    role: userProfile.role || "general", photo: publicProfile?.photo || "",
  }));
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState(null);
  const hosted = useLive(`rides:hosted:${user.uid}`, () => hostedRidesQuery(user.uid));
  const joined = useLive(`rides:joined:${user.uid}`, () => joinedRidesQuery(user.uid));
  const reviews = useLive(`reviews:for:${user.uid}`, () => reviewsForQuery(user.uid));
  const list = reviews.data || [];
  const insights = commuteInsights(joined.data || [], user.uid);
  const templates = (hosted.data || []).filter((r) => r.recurringDays?.length).slice(0, 5);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) { toast("Enter your name.", "error"); return; }
    if (!isValidPhone(form.phone)) { toast("Enter a valid phone number.", "error"); return; }
    if (!isValidUpi(form.upiId)) { toast("UPI ID should look like name@bank.", "error"); return; }
    setBusy(true);
    try {
      await saveProfile(user.uid, { ...form, name: form.name.trim(), phone: form.phone.trim(), upiId: form.upiId.trim(), emergencyContacts: userProfile.emergencyContacts || [] });
      toast("Profile saved.");
    } catch (err) { toast(errorMessage(err), "error"); }
    finally { setBusy(false); }
  };
  const photo = async (e) => {
    try { const url = await toAvatarDataUrl(e.target.files[0]); setForm((f) => ({ ...f, photo: url })); toast("Photo ready. Save to apply.", "warning"); }
    catch (err) { toast(err.message, "error"); }
  };

  return (
    <div className="page narrow">
      <PageHeader title="Profile" />
      <section className="card row">
        <Avatar name={form.name} photo={form.photo} size={72} />
        <div><h2>{displayName}</h2><p className="muted">{user.email}</p><Verification status={publicProfile?.verificationStatus} /></div>
      </section>
      <section className="stats">
        <div className="card stat"><strong>{insights.completed}</strong><span>completed rides</span></div>
        <div className="card stat"><strong>{money(insights.saved)}</strong><span>est. saved vs solo</span></div>
        <div className="card stat"><strong>{list.length ? (list.reduce((s, r) => s + r.rating, 0) / list.length).toFixed(1) : "—"}</strong><span>rating ({list.length})</span></div>
      </section>
      {insights.topRoute && <p className="muted">Your most frequent route: {insights.topRoute}</p>}
      <form className="card stack" onSubmit={save}>
        <h2>Details and privacy</h2>
        <label className="btn btn-outline"><Camera size={16} /> Change photo<input type="file" accept="image/*" hidden onChange={photo} /></label>
        {form.photo && <button type="button" className="btn-link" onClick={() => setForm((f) => ({ ...f, photo: "" }))}>Remove photo</button>}
        <Field label="Display name"><input required maxLength={80} value={form.name} onChange={set("name")} /></Field>
        <Field label="I am a"><select value={form.role} onChange={set("role")}><option value="student">Student</option><option value="general">General user</option></select></Field>
        <Field label="Phone (with country code)"><input type="tel" value={form.phone} onChange={set("phone")} placeholder="+91 98765 43210" /></Field>
        <Field label="UPI ID (to receive fare shares)"><input value={form.upiId} onChange={set("upiId")} placeholder="name@bank" /></Field>
        <label className="check"><input type="checkbox" checked={form.sharePhone} onChange={set("sharePhone")} /> Share my phone with confirmed co-riders</label>
        <button className="btn btn-primary" disabled={busy}><Save size={16} />{busy ? "Saving…" : "Save"}</button>
      </form>
      <VerificationCard uid={user.uid} status={publicProfile?.verificationStatus} userType={form.role} />
      <section className="card stack">
        <h2>Recurring ride templates</h2>
        {templates.length === 0 ? <span className="muted">Pick repeat days when posting a ride to save it here.</span>
          : templates.map((r) => <div key={r.id} className="list-row"><span><Repeat size={14} /> {r.recurringDays.join(", ")} · {r.pickupHub} → {r.dropHub} ({r.departureTime})</span><Link className="btn btn-outline" to={`/post?from=${r.id}`}>Use</Link></div>)}
      </section>
      <section className="card stack">
        <h2>Reviews about you</h2>
        {list.length === 0 ? <span className="muted">No reviews yet.</span> : list.map((r) => (
          <div key={r.id} className="list-row"><span><Stars value={r.rating} /> <strong>{r.reviewerName}</strong><br />{r.text}<br /><small className="muted">{dateTime(r.createdAt)}</small></span>
            <button type="button" className="btn-link" onClick={() => setReport({ type: "review", id: r.id, rideId: r.rideId, label: "review" })}>Report</button></div>
        ))}
      </section>
      <button type="button" className="btn btn-outline" onClick={() => shareText(`${displayName} invited you to share rides on TransitSplit.`, window.location.origin, toast)}><Share2 size={16} />Share TransitSplit (WhatsApp ride card)</button>
      <button type="button" className="btn btn-outline" onClick={logout}><LogOut size={16} />Sign out</button>
      {report && <ReportDialog target={report} onClose={() => setReport(null)} />}
    </div>
  );
}
