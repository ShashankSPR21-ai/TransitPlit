import {
  addDoc, collection, collectionGroup, doc, limit, orderBy, query, runTransaction, serverTimestamp, Timestamp, updateDoc, where,
} from "firebase/firestore";
import { db } from "../firebase/config";
import { applyBooking, bookingState, rideStatus } from "../utils/booking";
import { notify, notifyMany } from "./notifications";

export const recentRidesQuery = () => query(collection(db, "rides"), orderBy("createdAt", "desc"), limit(200));
export const rideRef = (id) => doc(db, "rides", id);
export const hostedRidesQuery = (uid) => query(collection(db, "rides"), where("hostUid", "==", uid));
export const joinedRidesQuery = (uid) => query(collection(db, "rides"), where("riders", "array-contains", uid));
export const requestedRidesQuery = (uid) => query(collection(db, "rides"), where("pendingRequests", "array-contains", uid));
export const myRequestsQuery = (uid) => query(collectionGroup(db, "requests"), where("uid", "==", uid));
export const requestsQuery = (rideId) => collection(db, "rides", rideId, "requests");
export const requestRef = (rideId, uid) => doc(db, "rides", rideId, "requests", uid);

const label = (ride) => `${ride.pickupHub} → ${ride.dropHub}`;

/** Fields the host may set when creating or editing a ride. */
export function rideDetails(form) {
  const departure = new Date(`${form.date}T${form.time}`);
  const place = (prefix, p) => ({
    [`${prefix}Hub`]: String(p.name || p.displayName).slice(0, 120),
    [`${prefix}Address`]: String(p.displayName || p.name).slice(0, 300),
    [`${prefix}Coords`]: { lat: Number(p.lat), lng: Number(p.lng) },
  });
  return {
    ...place("pickup", form.pickup),
    ...place("drop", form.drop),
    rideDate: form.date,
    departureTime: form.time,
    departureAt: Timestamp.fromDate(departure),
    departureWindow: departure.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }),
    mode: form.mode,
    bookingApp: form.bookingApp,
    // maxSeats keeps its original meaning: everyone in the vehicle, host included.
    maxSeats: Number(form.seats) + 1,
    quotedFare: Number(form.fare),
    vehicle: form.vehicle.trim().slice(0, 120),
    notes: form.notes.trim().slice(0, 500),
    womenOnly: Boolean(form.womenOnly),
    recurringDays: form.recurringDays,
    distanceKm: Number.isFinite(form.distanceKm) ? Math.round(form.distanceKm * 10) / 10 : null,
    durationMin: Number.isFinite(form.durationMin) ? Math.round(form.durationMin) : null,
  };
}

export async function createRide(user, name, form) {
  const ref = await addDoc(collection(db, "rides"), {
    ...rideDetails(form),
    hostUid: user.uid,
    hostName: name,
    hostIdVerified: false, // badges are read from publicProfiles, never from this field
    riders: [user.uid],
    pendingRequests: [],
    status: "open",
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export const updateRide = (rideId, form) => updateDoc(rideRef(rideId), { ...rideDetails(form), updatedAt: serverTimestamp() });

/**
 * Every seat change goes through this transaction: it re-reads the ride, so two
 * hosts' tabs (or a cancel racing an approval) can never over-fill a vehicle.
 */
export async function changeBooking({ rideId, actor, passengerUid, passengerName, to }) {
  const ride = await runTransaction(db, async (tx) => {
    const snap = await tx.get(rideRef(rideId));
    if (!snap.exists()) throw new Error("This ride no longer exists.");
    const data = snap.data();
    const reqSnap = await tx.get(requestRef(rideId, passengerUid));
    const request = reqSnap.exists() ? reqSnap.data() : null;
    const from = bookingState(data, passengerUid, request);
    const next = applyBooking(data, { actorUid: actor.uid, passengerUid, to, from });
    tx.update(rideRef(rideId), { ...next, updatedAt: serverTimestamp() });
    tx.set(requestRef(rideId, passengerUid), {
      uid: passengerUid,
      rideId,
      name: request?.name || passengerName || "Commuter",
      status: to,
      createdAt: request?.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return data;
  });

  const byHost = actor.uid === ride.hostUid;
  const messages = {
    pending: ["booking_request", `${passengerName || "Someone"} wants to join`],
    accepted: ["booking_accepted", "Your seat is confirmed"],
    rejected: ["booking_rejected", "Your request was declined"],
    removed: ["booking_rejected", "You were removed from a ride"],
    cancelled: ["booking_cancelled", `${passengerName || "A rider"} cancelled`],
  };
  const [type, title] = messages[to];
  await notify(byHost ? passengerUid : ride.hostUid, { type, rideId, actorId: actor.uid, title, body: label(ride) });
}

const STATUS_FLOW = { open: ["started", "cancelled"], started: ["completed", "cancelled"] };

export async function setRideStatus(ride, status, actorUid) {
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(rideRef(ride.id));
    const current = rideStatus(snap.data());
    if (!STATUS_FLOW[current]?.includes(status)) throw new Error(`A ${current} ride can't be marked ${status}.`);
    tx.update(rideRef(ride.id), { status, [`${status}At`]: serverTimestamp(), updatedAt: serverTimestamp() });
  });
  const others = [...new Set([...(ride.riders || []), ...(ride.pendingRequests || [])])];
  await notifyMany(others, { type: `ride_${status}`, rideId: ride.id, actorId: actorUid, title: `Ride ${status}`, body: label(ride) });
}

export const setFinalFare = (rideId, value) => updateDoc(rideRef(rideId), { finalFare: Number(value), updatedAt: serverTimestamp() });
