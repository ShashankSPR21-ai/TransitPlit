import { useState } from "react";
import { Copy, ExternalLink } from "lucide-react";
import { useToast } from "../context/toast";
import { useLive } from "../hooks/useLive";
import { myPaymentRef, ridePaymentsQuery, reviewPayment, submitPayment } from "../services/social";
import { setFinalFare } from "../services/rides";
import { GATEWAY_ENABLED, payWithGateway } from "../services/payments";
import { fareBreakdown } from "../utils/fare";
import { money } from "../utils/format";
import { errorMessage } from "../utils/errors";
import { rideStatus } from "../utils/booking";
import { Field, Status } from "./ui";

export default function FarePanel({ ride, uid, name, contacts }) {
  const toast = useToast();
  const hosting = ride.hostUid === uid;
  const fare = fareBreakdown(ride);
  const [final, setFinal] = useState("");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const all = useLive(hosting ? `payments:${ride.id}` : null, () => ridePaymentsQuery(ride.id));
  const own = useLive(hosting ? null : `payment:${ride.id}:${uid}`, () => myPaymentRef(ride.id, uid));
  const upiId = contacts.find((c) => c.uid === ride.hostUid)?.upiId;
  const upiLink = upiId ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(ride.hostName)}&am=${fare.share}&cu=INR&tn=${encodeURIComponent("TransitSplit ride share")}` : "";
  const run = async (fn, ok) => { setBusy(true); try { await fn(); if (ok) toast(ok); } catch (e) { toast(errorMessage(e), "error"); } finally { setBusy(false); } };
  const payment = own.data;
  const settled = ["confirmed", "gateway_verified"].includes(payment?.status);

  return (
    <section className="card stack">
      <h2>Fare split</h2>
      <dl className="kv">
        <dt>{fare.isFinal ? "Final bill" : "Estimated total"}</dt><dd>{money(fare.total)}</dd>
        <dt>People sharing now</dt><dd>{fare.riders}</dd>
        <dt>Each pays now</dt><dd><strong>{money(fare.share)}</strong></dd>
        <dt>If every seat fills</dt><dd>{money(fare.shareIfFull)}</dd>
      </dl>
      {hosting && rideStatus(ride) !== "cancelled" && (
        <form className="row" onSubmit={(e) => { e.preventDefault(); run(() => setFinalFare(ride.id, final), "Final bill saved."); }}>
          <input type="number" min={1} required aria-label="Final bill in rupees" placeholder="Final bill (₹)" value={final} onChange={(e) => setFinal(e.target.value)} />
          <button className="btn btn-outline" disabled={busy}>Save</button>
        </form>
      )}
      {hosting ? (
        <div className="stack">
          <h3>Payments from riders</h3>
          {(all.data || []).length === 0 && <span className="muted">No payments recorded yet.</span>}
          {(all.data || []).map((p) => (
            <div key={p.id} className="list-row">
              <span><strong>{p.payerName}</strong> · {money(p.amount)}<br /><small>Ref: {p.reference || "—"}</small></span>
              <Status value={p.status} />
              {p.status === "submitted" && <span className="row">
                <button type="button" className="btn btn-success" disabled={busy} onClick={() => run(() => reviewPayment(ride.id, p.payerUid, "confirmed"), "Confirmed.")}>I received it</button>
                <button type="button" className="btn btn-outline" disabled={busy} onClick={() => run(() => reviewPayment(ride.id, p.payerUid, "disputed"), "Marked as not received.")}>Not received</button>
              </span>}
            </div>
          ))}
          {!upiId && <span className="muted">Add your UPI ID in Profile, then reopen this ride so riders can pay you.</span>}
        </div>
      ) : (
        <div className="stack">
          {payment && <div className="row">Your payment of {money(payment.amount)}: <Status value={payment.status} /></div>}
          {!settled && rideStatus(ride) !== "cancelled" && <>
            {upiId ? <div className="row wrap">
              <a className="btn btn-primary" href={upiLink}><ExternalLink size={15} />Open UPI app · {money(fare.share)}</a>
              <button type="button" className="btn btn-outline" onClick={() => navigator.clipboard.writeText(upiId).then(() => toast("UPI ID copied."), () => toast("Copy failed.", "error"))}><Copy size={15} />{upiId}</button>
            </div> : <span className="muted">The host hasn't shared a UPI ID. Settle in cash or ask in chat.</span>}
            <form className="stack" onSubmit={(e) => { e.preventDefault(); run(() => submitPayment({ rideId: ride.id, payerUid: uid, payerName: name, hostUid: ride.hostUid, amount: fare.share, reference }), "Sent to the host for confirmation."); }}>
              <Field label="UPI transaction reference (or “cash”)" hint="Opening a UPI app does not prove payment; the host confirms it."><input required minLength={3} maxLength={60} value={reference} onChange={(e) => setReference(e.target.value)} /></Field>
              <button className="btn btn-outline" disabled={busy}>I've paid {money(fare.share)}</button>
            </form>
            {GATEWAY_ENABLED && <button type="button" className="btn btn-primary" disabled={busy} onClick={() => run(() => payWithGateway(ride.id), "Payment verified.")}>Pay online (verified)</button>}
          </>}
        </div>
      )}
    </section>
  );
}
