import { useState } from "react";
import { useAuth } from "../context/auth";
import { useToast } from "../context/toast";
import { submitReport } from "../services/social";
import { errorMessage } from "../utils/errors";
import { Field, Modal } from "./ui";

const REASONS = ["Unsafe driving", "Harassment or abuse", "No-show", "Fare or payment dispute", "Fake profile or ride", "Inappropriate content", "Other"];

export default function ReportDialog({ target, onClose }) {
  const { user } = useAuth();
  const toast = useToast();
  const [reason, setReason] = useState(REASONS[0]);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await submitReport({ reporterId: user.uid, targetType: target.type, targetId: target.id, rideId: target.rideId, reason, details });
      toast("Report sent to the TransitSplit admins.");
      onClose();
    } catch (err) { toast(errorMessage(err), "error"); setBusy(false); }
  };
  return (
    <Modal title={`Report ${target.label || target.type}`} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <Field label="Reason"><select value={reason} onChange={(e) => setReason(e.target.value)}>{REASONS.map((r) => <option key={r}>{r}</option>)}</select></Field>
        <Field label="What happened?"><textarea rows={4} required minLength={10} maxLength={1000} value={details} onChange={(e) => setDetails(e.target.value)} /></Field>
        <p className="muted small">Reports are reviewed by admins and are not monitored in real time. In danger, call emergency services.</p>
        <button className="btn btn-danger" disabled={busy}>{busy ? "Sending…" : "Submit report"}</button>
      </form>
    </Modal>
  );
}
