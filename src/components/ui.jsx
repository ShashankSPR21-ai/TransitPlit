import { useEffect, useRef } from "react";
import { AlertTriangle, BadgeCheck, Clock3, Inbox, ShieldX, Star, X } from "lucide-react";

export const Spinner = ({ label = "Loading…" }) => <div className="state" role="status"><span className="spinner" aria-hidden="true" />{label}</div>;
export const Empty = ({ title, children }) => <div className="state state-empty"><Inbox size={28} aria-hidden="true" /><strong>{title}</strong>{children}</div>;
export const ErrorState = ({ message, onRetry }) => (
  <div className="state state-error" role="alert"><AlertTriangle size={26} aria-hidden="true" /><span>{message}</span>{onRetry && <button type="button" className="btn btn-outline" onClick={onRetry}>Try again</button>}</div>
);
export const Field = ({ label, hint, children }) => <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
export const PageHeader = ({ title, subtitle, actions }) => (
  <header className="page-header"><div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{actions && <div className="row">{actions}</div>}</header>
);
export const Tabs = ({ items, value, onChange }) => (
  <div className="tabs" role="tablist">{items.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={value === id} className={value === id ? "active" : ""} onClick={() => onChange(id)}>{label}</button>)}</div>
);
const TONES = { open: "info", started: "success", completed: "muted", cancelled: "danger", pending: "warning", accepted: "success", rejected: "danger", removed: "danger", submitted: "warning", confirmed: "success", gateway_verified: "success", disputed: "danger", verified: "success", reviewing: "warning", resolved: "success", dismissed: "muted", not_submitted: "muted" };
export const Status = ({ value }) => <span className={`badge badge-${TONES[value] || "muted"}`}>{String(value).replace(/_/g, " ")}</span>;

export function Verification({ status, compact }) {
  if (status === "verified") return <span className="badge badge-info"><BadgeCheck size={13} /> Verified</span>;
  if (compact) return null;
  if (status === "pending") return <span className="badge badge-warning"><Clock3 size={13} /> Verification pending</span>;
  if (status === "rejected") return <span className="badge badge-danger"><ShieldX size={13} /> Verification rejected</span>;
  return <span className="badge badge-muted">Not verified</span>;
}

export const Stars = ({ value }) => <span className="stars" aria-label={`${value} out of 5`}>{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={14} className={n <= Math.round(value) ? "on" : ""} />)}</span>;
export const Avatar = ({ name, photo, size = 40 }) => photo
  ? <img className="avatar" src={photo} alt="" width={size} height={size} />
  : <span className="avatar" style={{ width: size, height: size }} aria-hidden="true">{String(name || "?").charAt(0).toUpperCase()}</span>;

export function Modal({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog ref={ref} className="modal" onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <div className="row between"><h2>{title}</h2><button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
      {children}
    </dialog>
  );
}
