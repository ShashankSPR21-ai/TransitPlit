// Runs against the Firestore emulator: npm run test:rules (needs Java 21+).
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import { assertFails, assertSucceeds, initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, collectionGroup, doc, getDoc, getDocs, query, serverTimestamp, setDoc, Timestamp, updateDoc, where, writeBatch } from "firebase/firestore";

let env;
const db = (uid, verified = true) => env.authenticatedContext(uid, { email: `${uid}@x.com`, email_verified: verified }).firestore();
const later = () => Timestamp.fromMillis(Date.now() + 86400000);
const details = () => ({
  pickupHub: "A", pickupAddress: "A", pickupCoords: { lat: 1, lng: 1 }, dropHub: "B", dropAddress: "B", dropCoords: { lat: 2, lng: 2 },
  departureAt: later(), departureWindow: "x", mode: "auto", maxSeats: 2, quotedFare: 100, womenOnly: false, vehicle: "", notes: "",
});
const ride = (over = {}) => ({ ...details(), hostUid: "host", hostName: "host", hostIdVerified: false, riders: ["host"], pendingRequests: [], status: "open", createdAt: Timestamp.now(), ...over });
const request = (uid, status) => ({ uid, rideId: "r1", name: uid, status, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });

function book(actor, passenger, status, arrays) {
  const d = db(actor);
  const batch = writeBatch(d);
  batch.update(doc(d, "rides/r1"), { ...arrays, updatedAt: serverTimestamp() });
  batch.set(doc(d, "rides/r1/requests", passenger), request(passenger, status));
  return batch.commit();
}
const seed = (data) => env.withSecurityRulesDisabled(async (ctx) => {
  for (const [path, value] of Object.entries(data)) await setDoc(doc(ctx.firestore(), path), value);
});

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: "demo-transitsplit", firestore: { rules: readFileSync("firestore.rules", "utf8") } });
});
afterAll(() => env?.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  const profiles = Object.fromEntries(["host", "a", "b", "eve"].map((u) => [`publicProfiles/${u}`, { uid: u, name: u, userType: "general", photo: "", verificationStatus: "not_submitted" }]));
  await seed({ ...profiles, "admins/boss": { note: "test" } });
});

describe("accounts and roles", () => {
  it("nobody can make themselves admin or verified", async () => {
    await assertFails(setDoc(doc(db("eve"), "admins/eve"), {}));
    await assertFails(updateDoc(doc(db("eve"), "publicProfiles/eve"), { verificationStatus: "verified" }));
    await assertFails(updateDoc(doc(db("eve"), "publicProfiles/eve"), { verificationStatus: "pending" }));
    await seed({ "users/eve": { uid: "eve", name: "eve", role: "general" } });
    await assertFails(updateDoc(doc(db("eve"), "users/eve"), { role: "admin" }));
    await assertFails(updateDoc(doc(db("eve"), "users/eve"), { isAdmin: true }));
    await assertSucceeds(updateDoc(doc(db("eve"), "users/eve"), { role: "student", updatedAt: serverTimestamp() }));
  });
  it("private profiles are private and listing is admin-only", async () => {
    await seed({ "users/a": { uid: "a", name: "a", phone: "123" } });
    await assertFails(getDoc(doc(db("eve"), "users/a")));
    await assertFails(getDocs(query(collection(db("eve"), "users"), where("phone", "==", "123"))));
    await assertSucceeds(getDocs(collection(db("boss"), "users")));
  });
  it("unverified emails and disabled accounts cannot write", async () => {
    await assertFails(getDoc(doc(db("a", false), "publicProfiles/host")));
    await seed({ "accountStatus/a": { disabled: true }, "rides/r1": ride() });
    await assertFails(book("a", "a", "pending", { pendingRequests: ["a"] }));
  });
});

describe("rides and bookings", () => {
  it("creates only well-formed rides owned by the caller", async () => {
    const good = ride({ createdAt: serverTimestamp() });
    await assertSucceeds(setDoc(doc(db("host"), "rides/new"), good));
    await assertFails(setDoc(doc(db("eve"), "rides/x"), good));
    await assertFails(setDoc(doc(db("host"), "rides/y"), { ...good, maxSeats: 50 }));
    await assertFails(setDoc(doc(db("host"), "rides/z"), { ...good, riders: ["host", "a"] }));
  });
  it("request → accept works; a stranger cannot accept", async () => {
    await seed({ "rides/r1": ride() });
    await assertSucceeds(book("a", "a", "pending", { pendingRequests: ["a"] }));
    await assertFails(book("eve", "a", "accepted", { pendingRequests: [], riders: ["host", "a"] }));
    await assertFails(book("a", "a", "accepted", { pendingRequests: [], riders: ["host", "a"] }));
    await assertSucceeds(book("host", "a", "accepted", { pendingRequests: [], riders: ["host", "a"] }));
  });
  it("enforces seat capacity", async () => {
    await seed({ "rides/r1": ride({ riders: ["host", "a"], pendingRequests: ["b"] }), "rides/r1/requests/b": { uid: "b", status: "pending" } });
    await assertFails(book("host", "b", "accepted", { pendingRequests: [], riders: ["host", "a", "b"] }));
  });
  it("rejects a request record that disagrees with the ride", async () => {
    await seed({ "rides/r1": ride() });
    await assertFails(setDoc(doc(db("a"), "rides/r1/requests/a"), request("a", "accepted")));
    await assertFails(updateDoc(doc(db("a"), "rides/r1"), { pendingRequests: ["a"] }));
  });
  it("lets riders leave and hosts remove, but not edit others' rides", async () => {
    await seed({ "rides/r1": ride({ riders: ["host", "a"] }), "rides/r1/requests/a": { uid: "a", status: "accepted" } });
    await assertFails(updateDoc(doc(db("eve"), "rides/r1"), { quotedFare: 1 }));
    await assertFails(updateDoc(doc(db("a"), "rides/r1"), { status: "cancelled" }));
    await assertSucceeds(book("a", "a", "cancelled", { riders: ["host"] }));
  });
  it("supports accepting a request made by the previous app version", async () => {
    const legacy = ride({ pendingRequests: ["a"] });
    delete legacy.status;
    await seed({ "rides/r1": legacy });
    await assertSucceeds(book("host", "a", "accepted", { pendingRequests: [], riders: ["host", "a"] }));
  });
  it("answers booking-history queries only for the owner", async () => {
    await seed({ "rides/r1": ride(), "rides/r1/requests/a": { uid: "a", status: "pending" } });
    await assertSucceeds(getDocs(query(collectionGroup(db("a"), "requests"), where("uid", "==", "a"))));
    await assertFails(getDocs(query(collectionGroup(db("eve"), "requests"), where("uid", "==", "a"))));
  });
});

describe("chat, location, payments, reviews", () => {
  const message = (uid) => ({ senderId: uid, senderName: uid, text: "hi", createdAt: serverTimestamp() });
  it("chat is for participants only, without impersonation", async () => {
    await seed({ "rides/r1": ride({ riders: ["host", "a"], pendingRequests: ["b"] }) });
    await assertSucceeds(setDoc(doc(db("a"), "rides/r1/messages/m1"), message("a")));
    await assertFails(setDoc(doc(db("b"), "rides/r1/messages/m2"), message("b")));
    await assertFails(getDocs(collection(db("eve"), "rides/r1/messages")));
    await assertFails(setDoc(doc(db("a"), "rides/r1/messages/m3"), { ...message("a"), senderName: "host" }));
  });
  it("only the host shares location, and only while started", async () => {
    const fix = (uid) => ({ uid, lat: 1, lng: 1, accuracy: 5, updatedAt: serverTimestamp() });
    await seed({ "rides/r1": ride({ riders: ["host", "a"] }) });
    await assertFails(setDoc(doc(db("host"), "rides/r1/location/current"), fix("host")));
    await seed({ "rides/r1": ride({ riders: ["host", "a"], status: "started" }) });
    await assertSucceeds(setDoc(doc(db("host"), "rides/r1/location/current"), fix("host")));
    await assertFails(setDoc(doc(db("a"), "rides/r1/location/current"), fix("a")));
    await assertFails(getDoc(doc(db("eve"), "rides/r1/location/current")));
  });
  it("a rider cannot mark their own payment confirmed", async () => {
    await seed({ "rides/r1": ride({ riders: ["host", "a"] }) });
    const pay = { rideId: "r1", payerUid: "a", payerName: "a", hostUid: "host", amount: 50, method: "upi", reference: "ref123", status: "submitted", updatedAt: serverTimestamp() };
    const path = "rides/r1/payments/a";
    await assertFails(setDoc(doc(db("a"), path), { ...pay, status: "confirmed" }));
    await assertSucceeds(setDoc(doc(db("a"), path), pay));
    await assertFails(updateDoc(doc(db("a"), path), { status: "gateway_verified" }));
    await assertSucceeds(updateDoc(doc(db("host"), path), { status: "confirmed", updatedAt: serverTimestamp() }));
    await assertFails(setDoc(doc(db("a"), path), pay));
  });
  it("reviews: participants of completed rides, once", async () => {
    await seed({ "rides/r1": ride({ riders: ["host", "a"], status: "completed" }) });
    const review = (uid) => ({ rideId: "r1", reviewerId: uid, reviewerName: uid, revieweeId: "host", rating: 5, text: "", createdAt: serverTimestamp() });
    await assertFails(setDoc(doc(db("eve"), "reviews/r1_eve_host"), review("eve")));
    await assertSucceeds(setDoc(doc(db("a"), "reviews/r1_a_host"), review("a")));
    await assertFails(setDoc(doc(db("a"), "reviews/r1_a_host"), { ...review("a"), rating: 1 }));
    await assertFails(setDoc(doc(db("a"), "reviews/another-id"), review("a")));
  });
});

describe("admin", () => {
  it("only admins decide reports, and audit logs are immutable", async () => {
    await seed({ "reports/x": { reporterId: "a", targetType: "ride", status: "open" }, "adminLogs/l": { adminId: "boss" } });
    await assertFails(updateDoc(doc(db("a"), "reports/x"), { status: "dismissed" }));
    await assertSucceeds(updateDoc(doc(db("boss"), "reports/x"), { status: "resolved", updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(db("boss"), "adminLogs/l"), { adminId: "x" }));
  });
});
