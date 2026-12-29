import { useEffect, useRef } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, MessageCircle, Share2 } from "lucide-react";
import RideMap from "../components/map/RideMap";
import RouteSummary from "../components/RouteSummary";
import { ErrorState, Spinner, Status } from "../components/ui";
import { useAuth } from "../context/auth";
import { useToast } from "../context/toast";
import { useLive } from "../hooks/useLive";
import { useRoute } from "../hooks/useRoute";
import { useGeolocation } from "../hooks/useGeolocation";
import { useNow } from "../hooks/useMisc";
import { rideRef } from "../services/rides";
import { clearLocation, locationRef, writeLocation } from "../services/social";
import { haversineKm, shouldWriteLocation } from "../utils/geo";
import { isHost, isParticipant, rideStatus } from "../utils/booking";
import { duration, km, timeAgo, toDate } from "../utils/format";
import { errorMessage } from "../utils/errors";
import { shareText } from "../utils/share";

export default function LiveTrackPage() {
  const { rideId } = useParams();
  const toast = useToast();
  const { user } = useAuth();
  const now = useNow(10000);
  const { data: ride, loading, error } = useLive(`ride:${rideId}`, () => rideRef(rideId));
  const member = isParticipant(ride, user.uid);
  const hosting = isHost(ride, user.uid);
  const started = rideStatus(ride) === "started";
  const live = useLive(member && started ? `location:${rideId}` : null, () => locationRef(rideId));
  const gps = useGeolocation();
  const last = useRef(null);
  const sharing = hosting && started && gps.watching;
  const { stop, watching, position } = gps;

  // Throttled writes: at most one every 15 s, only on movement (or a 60 s heartbeat).
  useEffect(() => {
    if (!sharing || !position) return;
    if (!shouldWriteLocation(last.current, position, Date.now())) return;
    last.current = { ...position, at: Date.now() };
    writeLocation(rideId, user.uid, position).catch((e) => toast(errorMessage(e), "error"));
  }, [sharing, position, rideId, user.uid, toast, now]);

  useEffect(() => { if (!started && watching) stop(); }, [started, watching, stop]);
  // Leaving the screen ends sharing and removes the stored position.
  useEffect(() => () => { if (last.current) clearLocation(rideId).catch(() => {}); }, [rideId]);

  const stopSharing = () => { stop(); last.current = null; clearLocation(rideId).catch(() => {}); };

  const driver = started ? (hosting && gps.position ? gps.position : live.data) : null;
  const route = useRoute(ride?.pickupCoords, ride?.dropCoords);
  const updated = toDate(live.data?.updatedAt);
  const stale = updated && now - updated.getTime() > 120000;
  // ETA scales the road route's average speed by the remaining straight-line distance.
  const remaining = driver && ride ? haversineKm(driver, ride.dropCoords) * 1.3 : null;
  const eta = remaining != null && route.route?.distanceKm ? (remaining / route.route.distanceKm) * route.route.durationMin : null;

  if (loading) return <Spinner />;
  if (error || !ride) return <ErrorState message={error ? errorMessage(error) : "Ride not found."} />;
  if (!member) return <ErrorState message="Only the driver and confirmed passengers can track this ride." />;

  const shareTrip = () => {
    const where = driver ? ` Last position: https://www.openstreetmap.org/?mlat=${driver.lat}&mlon=${driver.lng}#map=16/${driver.lat}/${driver.lng}` : "";
    shareText(`I'm on a TransitSplit ride from ${ride.pickupAddress || ride.pickupHub} to ${ride.dropAddress || ride.dropHub} with ${ride.hostName}.${ride.vehicle ? ` Vehicle: ${ride.vehicle}.` : ""}${where}`, window.location.origin, toast);
  };

  return (
    <div className="page">
      <header className="page-header">
        <div className="row"><Link to={`/ride/${rideId}`} className="icon-btn" aria-label="Back to ride"><ArrowLeft size={20} /></Link><div><h1>Live tracking</h1><p>{ride.pickupHub} → {ride.dropHub} <Status value={rideStatus(ride)} /></p></div></div>
        <div className="row"><button type="button" className="btn btn-outline" onClick={shareTrip}><Share2 size={15} />Share trip</button><Link className="btn btn-outline" to={`/ride/${rideId}/chat`}><MessageCircle size={15} />Chat</Link></div>
      </header>
      <RideMap pickup={{ ...ride.pickupCoords, displayName: ride.pickupAddress }} drop={{ ...ride.dropCoords, displayName: ride.dropAddress }} driver={driver}
        routes={route.routes} routeIndex={route.index} onSelectRoute={route.select} routeLoading={route.loading} routeError={route.error} onRetryRoute={route.retry} height="min(62vh, 560px)" />
      <RouteSummary routes={route.routes} index={route.index} onSelect={route.select} />
      <section className="card stack">
        {!started && <span>Live location appears once the driver starts the ride.</span>}
        {started && !hosting && (live.data
          ? <><strong className={stale ? "warning-text" : "success-text"}>{stale ? "Location may be out of date" : "Receiving driver location"}</strong><span>Last update {timeAgo(live.data.updatedAt, now)} · accuracy ±{live.data.accuracy} m</span></>
          : <span>The driver isn't sharing location right now.</span>)}
        {started && eta != null && <span>About {km(remaining)} to go · roughly {duration(eta)} (estimate, no live traffic)</span>}
        {hosting && started && <>
          {gps.watching
            ? <button type="button" className="btn btn-danger" onClick={stopSharing}>Stop sharing my location</button>
            : <button type="button" className="btn btn-primary" onClick={gps.watch}>Share my live location with passengers</button>}
          <small className="muted">Sharing works while this screen stays open. Browsers pause GPS in the background.</small>
        </>}
        {gps.error && <span className="error-text">{gps.error}</span>}
      </section>
    </div>
  );
}
