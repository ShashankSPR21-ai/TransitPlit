import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Flag, MessageCircle, Navigation, Pencil, Phone, Repeat, Share2 } from "lucide-react";
import RideMap from "../components/map/RideMap";
import RouteSummary from "../components/RouteSummary";
import FarePanel from "../components/FarePanel";
import ReviewPanel from "../components/ReviewPanel";
import ReportDialog from "../components/ReportDialog";
import { Avatar, ErrorState, Spinner, Stars, Status, Verification } from "../components/ui";
import { useAuth } from "../context/auth";
import { useToast } from "../context/toast";
import { useLive } from "../hooks/useLive";
import { useRoute } from "../hooks/useRoute";
import { changeBooking, requestRef, requestsQuery, rideRef, setRideStatus } from "../services/rides";
import { publicProfileRef } from "../services/users";
import { contactsQuery, publishContact, reviewsForQuery } from "../services/social";
import { bookingState, isHost, isParticipant, rideStatus, seatsLeft } from "../utils/booking";
import { dateTime } from "../utils/format";
import { errorMessage } from "../utils/errors";
import { shareText } from "../utils/share";
import { BOOKING_APPS } from "../data/hubs";

function Person({ uid, name, role, phone, onReport, children }) {
  const profile = useLive(`profile:${uid}`, () => publicProfileRef(uid));
  const reviews = useLive(`reviews:for:${uid}`, () => reviewsForQuery(uid));
  const list = reviews.data || [];
  const avg = list.length ? list.reduce((s, r) => s + r.rating, 0) / list.length : 0;
  return (
    <div className="list-row">
      <span className="row">
        <Avatar name={name} photo={profile.data?.photo} />
        <span><strong>{profile.data?.name || name || "Commuter"}</strong> <small>{role}</small><br />
          <Verification status={profile.data?.verificationStatus} />{" "}
          {list.length > 0 ? <><Stars value={avg} /> <small>({list.length})</small></> : <small className="muted">No ratings yet</small>}
        </span>
      </span>
      <span className="row">
        {phone && <a className="icon-btn" href={`tel:${phone.replace(/[^+\d]/g, "")}`} aria-label={`Call ${name}`}><Phone size={17} /></a>}
        {onReport && <button type="button" className="icon-btn" onClick={onReport} aria-label={`Report ${name}`}><Flag size={17} /></button>}
        {children}
      </span>
    </div>
  );
}

export default function RideDetailsPage() {
  const { rideId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user, userProfile, displayName } = useAuth();
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState(null);
  const { data: ride, loading, error } = useLive(`ride:${rideId}`, () => rideRef(rideId));
  const hosting = isHost(ride, user.uid);
  const member = isParticipant(ride, user.uid);
  const requests = useLive(hosting ? `requests:${rideId}` : null, () => requestsQuery(rideId));
  const ownRequest = useLive(ride && !hosting ? `request:${rideId}:${user.uid}` : null, () => requestRef(rideId, user.uid));
  const contacts = useLive(member ? `contacts:${rideId}` : null, () => contactsQuery(rideId));
  const route = useRoute(ride?.pickupCoords, ride?.dropCoords);

  // Publish the contact details this participant agreed to share.
  useEffect(() => {
    if (member && userProfile) publishContact(rideId, user.uid, userProfile, displayName).catch(() => {});
  }, [member, rideId, user.uid, userProfile, displayName]);

  if (loading) return <Spinner />;
  if (error || !ride) return <ErrorState message={error ? errorMessage(error) : "Ride not found."} />;

  const status = rideStatus(ride);
  const state = bookingState(ride, user.uid, ownRequest.data);
  const people = contacts.data || [];
  const nameOf = (uid) => (uid === ride.hostUid ? ride.hostName : requests.data?.find((r) => r.id === uid)?.name || people.find((c) => c.uid === uid)?.name || `Rider ${uid.slice(0, 5)}`);
  const run = async (fn, ok) => { setBusy(true); try { await fn(); if (ok) toast(ok); } catch (e) { toast(errorMessage(e), "error"); } finally { setBusy(false); } };
  const book = (passengerUid, to, ok) => run(() => changeBooking({ rideId, actor: user, passengerUid, passengerName: passengerUid === user.uid ? displayName : nameOf(passengerUid), to }), ok);
  const statusAction = (to, confirmText) => { if (!confirmText || window.confirm(confirmText)) run(() => setRideStatus(ride, to, user.uid), `Ride ${to}.`); };
  const share = () => shareText(`TransitSplit ride: ${ride.pickupHub} → ${ride.dropHub}, ${dateTime(ride.departureAt) || ride.departureWindow}`, `${window.location.origin}/ride/${rideId}`, toast);

  return (
    <div className="page">
      <header className="page-header">
        <div><h1>{ride.pickupHub} → {ride.dropHub}</h1><p>{dateTime(ride.departureAt) || ride.departureWindow} · <Status value={status} /> {ride.womenOnly && <span className="badge badge-women">Women-only</span>}</p></div>
        <div className="row wrap">
          <button type="button" className="btn btn-outline" onClick={share}><Share2 size={15} />Share</button>
          {member && <Link className="btn btn-outline" to={`/ride/${rideId}/chat`}><MessageCircle size={15} />Chat</Link>}
          {member && <Link className="btn btn-outline" to={`/ride/${rideId}/track`}><Navigation size={15} />Track</Link>}
          {hosting && status === "open" && <Link className="btn btn-outline" to={`/ride/${rideId}/edit`}><Pencil size={15} />Edit</Link>}
          {hosting && <button type="button" className="btn btn-outline" onClick={() => navigate(`/post?from=${rideId}`)}><Repeat size={15} />Repeat</button>}
        </div>
      </header>

      <div className="split">
        <div className="stack">
          <RideMap pickup={{ ...ride.pickupCoords, displayName: ride.pickupAddress }} drop={{ ...ride.dropCoords, displayName: ride.dropAddress }} routes={route.routes} routeIndex={route.index} onSelectRoute={route.select} routeLoading={route.loading} routeError={route.error} onRetryRoute={route.retry} />
          <RouteSummary routes={route.routes} index={route.index} onSelect={route.select} />
          <section className="card">
            <dl className="kv">
              <dt>Pickup</dt><dd>{ride.pickupAddress || ride.pickupHub}</dd>
              <dt>Destination</dt><dd>{ride.dropAddress || ride.dropHub}</dd>
              <dt>Booking via</dt><dd>{BOOKING_APPS.find((a) => a.id === ride.bookingApp)?.name || "—"} · {ride.mode}</dd>
              {ride.vehicle && <><dt>Vehicle</dt><dd>{ride.vehicle}</dd></>}
              {ride.notes && <><dt>Instructions</dt><dd>{ride.notes}</dd></>}
              {ride.recurringDays?.length > 0 && <><dt>Repeats</dt><dd>{ride.recurringDays.join(", ")}</dd></>}
              {ride.cancelReason && <><dt>Cancelled because</dt><dd>{ride.cancelReason}</dd></>}
            </dl>
          </section>
        </div>

        <div className="stack">
          {!hosting && status === "open" && (
            <section className="card stack">
              <div className="row between"><strong>{seatsLeft(ride)} seat(s) left</strong>{state !== "none" && <Status value={state} />}</div>
              {["none", "cancelled"].includes(state) && seatsLeft(ride) > 0 && <>
                {ride.womenOnly && <p className="muted small">This ride is marked women-only. Request only if that applies to you; the host decides.</p>}
                <button type="button" className="btn btn-primary" disabled={busy} onClick={() => book(user.uid, "pending", "Request sent.")}>Request to join</button>
              </>}
              {state === "pending" && <button type="button" className="btn btn-outline" disabled={busy} onClick={() => book(user.uid, "cancelled", "Request cancelled.")}>Cancel request</button>}
              {state === "accepted" && <button type="button" className="btn btn-outline" disabled={busy} onClick={() => window.confirm("Give up your seat?") && book(user.uid, "cancelled", "Booking cancelled.")}>Cancel booking</button>}
              {state === "rejected" && <span className="muted">The host declined this request.</span>}
            </section>
          )}

          {hosting && ["open", "started"].includes(status) && (
            <section className="card row wrap">
              {status === "open" && <button type="button" className="btn btn-primary" disabled={busy} onClick={() => statusAction("started")}>Start ride</button>}
              {status === "started" && <button type="button" className="btn btn-success" disabled={busy} onClick={() => statusAction("completed")}>Complete ride</button>}
              <button type="button" className="btn btn-danger" disabled={busy} onClick={() => statusAction("cancelled", "Cancel this ride for everyone?")}>Cancel ride</button>
            </section>
          )}

          {hosting && status === "open" && ride.pendingRequests?.length > 0 && (
            <section className="card stack">
              <h2>Requests ({ride.pendingRequests.length})</h2>
              {ride.pendingRequests.map((uid) => (
                <Person key={uid} uid={uid} name={nameOf(uid)} role="wants to join">
                  <button type="button" className="btn btn-success" disabled={busy || seatsLeft(ride) < 1} onClick={() => book(uid, "accepted", "Accepted.")}>Accept</button>
                  <button type="button" className="btn btn-outline" disabled={busy} onClick={() => book(uid, "rejected", "Declined.")}>Decline</button>
                </Person>
              ))}
            </section>
          )}

          <section className="card stack">
            <h2>On this ride ({ride.riders?.length || 1}/{ride.maxSeats})</h2>
            {(ride.riders || [ride.hostUid]).map((uid) => (
              <Person key={uid} uid={uid} name={nameOf(uid)} role={uid === ride.hostUid ? "Driver / host" : "Passenger"}
                phone={uid !== user.uid && ["open", "started"].includes(status) ? people.find((c) => c.uid === uid)?.phone : ""}
                onReport={uid !== user.uid ? () => setReport({ type: "user", id: uid, rideId, label: "user" }) : null}>
                {hosting && uid !== user.uid && status === "open" && <button type="button" className="btn btn-outline" disabled={busy} onClick={() => window.confirm("Remove this rider?") && book(uid, "removed", "Rider removed.")}>Remove</button>}
              </Person>
            ))}
          </section>

          {member && <FarePanel ride={ride} uid={user.uid} name={displayName} contacts={people} />}
          {member && status === "completed" && <ReviewPanel ride={ride} uid={user.uid} name={displayName} people={(ride.riders || []).map((uid) => ({ uid, name: nameOf(uid) }))} />}
          {!hosting && <button type="button" className="btn-link" onClick={() => setReport({ type: "ride", id: rideId, rideId, label: "ride" })}><Flag size={14} /> Report this ride</button>}
        </div>
      </div>
      {report && <ReportDialog target={report} onClose={() => setReport(null)} />}
    </div>
  );
}
