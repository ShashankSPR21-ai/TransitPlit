import { useState } from "react";
import { Link } from "react-router-dom";
import { MessageSquare, Phone, Siren, Trash2 } from "lucide-react";
import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "../firebase/config";
import { Empty, Field, PageHeader, Status, Verification } from "../components/ui";
import { useAuth } from "../context/auth";
import { useToast } from "../context/toast";
import { useLive } from "../hooks/useLive";
import { useGeolocation } from "../hooks/useGeolocation";
import { joinedRidesQuery } from "../services/rides";
import { myReportsQuery, sendMessage } from "../services/social";
import { notifyMany } from "../services/notifications";
import { rideStatus } from "../utils/booking";
import { isValidPhone } from "../utils/validation";
import { errorMessage } from "../utils/errors";

const EMERGENCY = import.meta.env.VITE_EMERGENCY_NUMBER || "112";

export default function SafetyPage() {
  const { user, userProfile, publicProfile, displayName } = useAuth();
  const toast = useToast();
  const gps = useGeolocation();
  const [contact, setContact] = useState({ name: "", phone: "" });
  const contacts = userProfile.emergencyContacts || [];
  const rides = useLive(`rides:joined:${user.uid}`, () => joinedRidesQuery(user.uid));
  const reports = useLive(`reports:${user.uid}`, () => myReportsQuery(user.uid));
  const active = (rides.data || []).find((r) => rideStatus(r) === "started");
  const link = gps.position ? `https://www.openstreetmap.org/?mlat=${gps.position.lat}&mlon=${gps.position.lng}` : "";
  const sms = `EMERGENCY: ${displayName} needs help.${link ? ` Location: ${link}` : ""}`;

  const saveContacts = (list) => updateDoc(doc(db, "users", user.uid), { emergencyContacts: list, updatedAt: serverTimestamp() }).catch((e) => toast(errorMessage(e), "error"));
  const add = (e) => {
    e.preventDefault();
    if (!isValidPhone(contact.phone)) { toast("Enter a valid phone number.", "error"); return; }
    saveContacts([...contacts, contact]);
    setContact({ name: "", phone: "" });
  };
  const alertRiders = async () => {
    if (!window.confirm("Send an in-app alert to everyone on your active ride? This does NOT contact emergency services.")) return;
    try {
      await sendMessage(active.id, user, displayName, `🚨 SOS: I need help.${link ? ` ${link}` : ""}`);
      await notifyMany(active.riders, { type: "sos", rideId: active.id, actorId: user.uid, title: `SOS from ${displayName}`, body: "Open the ride chat now." });
      toast("In-app alert sent to your ride.", "warning");
    } catch (e) { toast(errorMessage(e), "error"); }
  };

  return (
    <div className="page narrow">
      <PageHeader title="Safety centre" />
      <section className="card stack sos">
        <h2><Siren size={20} /> Emergency</h2>
        <a className="btn btn-danger btn-big" href={`tel:${EMERGENCY}`}><Phone size={18} /> Call emergency services ({EMERGENCY})</a>
        <small>Opens your phone dialer. TransitSplit itself cannot contact police or ambulance.</small>
        <button type="button" className="btn btn-outline" onClick={gps.locate} disabled={gps.busy}>{gps.position ? "Location attached to messages ✓" : "Attach my location to messages"}</button>
        {gps.error && <span className="error-text">{gps.error}</span>}
        {contacts.map((c) => <a key={c.phone} className="btn btn-outline" href={`sms:${c.phone.replace(/[^+\d]/g, "")}?body=${encodeURIComponent(sms)}`}><MessageSquare size={16} /> Text {c.name}</a>)}
        {active ? <button type="button" className="btn btn-danger" onClick={alertRiders}>Alert my co-riders in the app</button> : <small className="muted">In-app alerts are available during a started ride.</small>}
      </section>
      <section className="card stack">
        <h2>Emergency contacts</h2>
        {contacts.length === 0 && <span className="muted">Add up to 5 people you trust.</span>}
        {contacts.map((c, i) => <div className="list-row" key={`${c.phone}-${i}`}><span><strong>{c.name}</strong> · {c.phone}</span><button type="button" className="icon-btn" aria-label={`Remove ${c.name}`} onClick={() => saveContacts(contacts.filter((_, j) => j !== i))}><Trash2 size={16} /></button></div>)}
        {contacts.length < 5 && <form className="form-grid" onSubmit={add}>
          <Field label="Name"><input required maxLength={60} value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} /></Field>
          <Field label="Phone"><input required type="tel" value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} /></Field>
          <button className="btn btn-outline">Add contact</button>
        </form>}
      </section>
      <section className="card stack">
        <h2>Verification and trips</h2>
        <div className="row">Your status: <Verification status={publicProfile?.verificationStatus} /> <Link className="btn-link" to="/profile">Manage</Link></div>
        <span>Driver and passenger verification badges appear on every ride's page. An email address alone is not identity proof.</span>
        {active && <Link className="btn btn-outline" to={`/ride/${active.id}/track`}>Share my current trip</Link>}
        <Link className="btn-link" to="/rides">Ride history</Link>
      </section>
      <section className="card stack">
        <h2>Safety guidelines</h2>
        <ul className="bullets">
          <li>Check the driver's name, vehicle number and verification badge before boarding.</li>
          <li>Meet at a busy, well-lit public point such as a station gate.</li>
          <li>Share your trip with someone you trust before you leave.</li>
          <li>Pay only your share, and never share OTPs or UPI PINs.</li>
          <li>Leave the ride in a safe public place if you feel unsafe.</li>
        </ul>
      </section>
      <section className="card stack">
        <h2>My reports</h2>
        <span className="muted small">Report a person or ride from its ride page.</span>
        {(reports.data || []).length === 0 ? <Empty title="No reports filed" /> : reports.data.map((r) => <div key={r.id} className="list-row"><span><strong>{r.reason}</strong> · {r.targetType}<br /><small>{r.adminNote}</small></span><Status value={r.status} /></div>)}
      </section>
    </div>
  );
}
