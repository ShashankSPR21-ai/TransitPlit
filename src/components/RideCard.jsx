import { Link } from "react-router-dom";
import { Armchair, Clock, Route } from "lucide-react";
import { publicProfileRef } from "../services/users";
import { useLive } from "../hooks/useLive";
import { rideStatus, seatsLeft } from "../utils/booking";
import { perPerson } from "../utils/fare";
import { dateTime, duration, km, money } from "../utils/format";
import { Avatar, Status, Verification } from "./ui";

export default function RideCard({ ride, reasons = [], badge }) {
  const { data: host } = useLive(`profile:${ride.hostUid}`, () => publicProfileRef(ride.hostUid));
  const left = seatsLeft(ride);
  return (
    <Link to={`/ride/${ride.id}`} className="card ride-card">
      <div className="row between">
        <span className="row"><Avatar name={ride.hostName} photo={host?.photo} size={36} /><span><strong>{host?.name || ride.hostName}</strong><br /><Verification status={host?.verificationStatus} compact /></span></span>
        <span className="price">{money(perPerson(ride.quotedFare, ride.maxSeats))}<small>per person if full</small></span>
      </div>
      <ol className="route-line"><li>{ride.pickupHub}</li><li>{ride.dropHub}</li></ol>
      <div className="meta">
        <span><Clock size={14} />{dateTime(ride.departureAt) || ride.departureWindow || "Date not set"}</span>
        <span><Armchair size={14} />{left} seat{left === 1 ? "" : "s"} left</span>
        {ride.distanceKm != null && <span><Route size={14} />{km(ride.distanceKm)} · {duration(ride.durationMin)}</span>}
      </div>
      <div className="chips">
        <Status value={rideStatus(ride)} />
        {badge && <Status value={badge} />}
        {ride.womenOnly && <span className="badge badge-women">Women-only</span>}
        {reasons.map((r) => <span key={r} className="badge badge-muted">{r}</span>)}
      </div>
    </Link>
  );
}
