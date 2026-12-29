// Booking state machine. firestore.rules enforces the same transitions server-side;
// keep the two in step.
import { toDate } from "./format.js";

export const TRANSITIONS = {
  passenger: { none: ["pending"], cancelled: ["pending"], pending: ["cancelled"], accepted: ["cancelled"] },
  host: { pending: ["accepted", "rejected"], accepted: ["removed"] },
};

export const canTransition = (actor, from, to) => Boolean(TRANSITIONS[actor]?.[from || "none"]?.includes(to));

export const rideStatus = (ride) => ride?.status || "open";
export const isHost = (ride, uid) => Boolean(uid) && ride?.hostUid === uid;
export const isParticipant = (ride, uid) => Boolean(uid) && (isHost(ride, uid) || Boolean(ride?.riders?.includes(uid)));
export const seatsLeft = (ride) => Math.max(0, (Number(ride?.maxSeats) || 0) - (ride?.riders?.length || 1));

export function hasDeparted(ride, now = Date.now()) {
  const d = toDate(ride?.departureAt);
  if (d) return d.getTime() < now - 60 * 60 * 1000;
  // Rides from the previous version have no date; treat them as expired a day after posting.
  const posted = toDate(ride?.createdAt);
  return posted ? posted.getTime() < now - 24 * 60 * 60 * 1000 : false;
}

export function bookingState(ride, uid, request) {
  if (ride?.riders?.includes(uid)) return "accepted";
  if (ride?.pendingRequests?.includes(uid)) return "pending";
  return request?.status === "accepted" || request?.status === "pending" ? "cancelled" : request?.status || "none";
}

/**
 * Pure computation of a booking change. Returns the new arrays or throws.
 * Used inside a Firestore transaction so it always sees fresh data.
 */
export function applyBooking(ride, { actorUid, passengerUid, to, from }) {
  const actor = actorUid === ride.hostUid ? "host" : "passenger";
  if (actor === "passenger" && actorUid !== passengerUid) throw new Error("Not allowed.");
  if (passengerUid === ride.hostUid) throw new Error("The host is already on this ride.");
  if (!canTransition(actor, from, to)) {
    throw new Error(from === "rejected" ? "The host declined this request." : `This booking is already ${from}.`);
  }
  if (rideStatus(ride) !== "open") throw new Error("This ride is no longer open for booking changes.");
  const riders = ride.riders || [];
  const pending = ride.pendingRequests || [];
  if (to === "pending" || to === "accepted") {
    if (seatsLeft(ride) < 1) throw new Error("No seats left on this ride.");
  }
  return {
    riders: to === "accepted" ? [...riders, passengerUid] : riders.filter((u) => u !== passengerUid),
    pendingRequests: to === "pending" ? [...pending, passengerUid] : pending.filter((u) => u !== passengerUid),
  };
}
