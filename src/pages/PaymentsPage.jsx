import { useState } from "react";
import { Link } from "react-router-dom";
import { Empty, ErrorState, PageHeader, Spinner, Status, Tabs } from "../components/ui";
import { useAuth } from "../context/auth";
import { useLive } from "../hooks/useLive";
import { paidByMeQuery, paidToMeQuery } from "../services/social";
import { dateTime, money, toDate } from "../utils/format";
import { errorMessage } from "../utils/errors";

export default function PaymentsPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState("paid");
  const paid = useLive(`payments:by:${user.uid}`, () => paidByMeQuery(user.uid));
  const received = useLive(`payments:to:${user.uid}`, () => paidToMeQuery(user.uid));
  const active = tab === "paid" ? paid : received;
  const list = [...(active.data || [])].sort((a, b) => (toDate(b.updatedAt) || 0) - (toDate(a.updatedAt) || 0));
  const confirmed = list.filter((p) => ["confirmed", "gateway_verified"].includes(p.status)).reduce((s, p) => s + p.amount, 0);
  return (
    <div className="page narrow">
      <PageHeader title="Payments" subtitle="Only host-confirmed or gateway-verified payments count as paid." />
      <Tabs value={tab} onChange={setTab} items={[["paid", "I paid"], ["received", "Paid to me"]]} />
      <div className="card stat"><strong>{money(confirmed)}</strong><span>confirmed</span></div>
      {active.loading ? <Spinner /> : active.error ? <ErrorState message={errorMessage(active.error)} /> : list.length === 0 ? <Empty title="No payments yet" />
        : list.map((p) => (
          <Link key={`${p.rideId}-${p.payerUid}`} to={`/ride/${p.rideId}`} className="card list-row">
            <span><strong>{money(p.amount)}</strong> {tab === "received" && `from ${p.payerName}`}<br /><small className="muted">{dateTime(p.updatedAt)} · {p.method} · Ref {p.reference || "—"}</small></span>
            <Status value={p.status} />
          </Link>
        ))}
    </div>
  );
}
