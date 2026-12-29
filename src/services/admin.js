// Uses the separate admin app/session. Every mutation writes an audit log in the same batch.
import { collection, collectionGroup, doc, getCountFromServer, limit, query, serverTimestamp, where, writeBatch } from "firebase/firestore";
import { adminDb as db, adminAuth } from "../firebase/config";

export const listQuery = (name) => query(collection(db, name), limit(500));
export const adminDoc = (...path) => doc(db, ...path);

export async function loadStats() {
  const count = async (q) => (await getCountFromServer(q)).data().count;
  const col = (n) => collection(db, n);
  const entries = {
    "Registered users": col("users"),
    "Total rides": col("rides"),
    "Active rides": query(col("rides"), where("status", "==", "started")),
    "Completed rides": query(col("rides"), where("status", "==", "completed")),
    "Pending booking requests": query(collectionGroup(db, "requests"), where("status", "==", "pending")),
    "Pending verifications": query(col("verifications"), where("status", "==", "pending")),
    "Open user reports": query(col("reports"), where("targetType", "==", "user"), where("status", "in", ["open", "reviewing"])),
    "Open ride reports": query(col("reports"), where("targetType", "==", "ride"), where("status", "in", ["open", "reviewing"])),
  };
  return Promise.all(Object.entries(entries).map(async ([label, q]) => [label, await count(q)]));
}

async function act(action, targetType, targetId, note, apply) {
  const batch = writeBatch(db);
  apply(batch);
  batch.set(doc(collection(db, "adminLogs")), {
    adminId: adminAuth.currentUser.uid, action, targetType, targetId, note: String(note || "").slice(0, 500), createdAt: serverTimestamp(),
  });
  await batch.commit();
}

export const setAccountDisabled = (uid, disabled, note) =>
  act(disabled ? "disable_account" : "enable_account", "user", uid, note, (b) =>
    b.set(adminDoc("accountStatus", uid), { disabled, reason: note || "", updatedAt: serverTimestamp() }));

export const decideVerification = (uid, status, note) =>
  act(`verification_${status}`, "user", uid, note, (b) => {
    b.update(adminDoc("verifications", uid), { status, note: note || "", reviewedBy: adminAuth.currentUser.uid, reviewedAt: serverTimestamp() });
    b.set(adminDoc("publicProfiles", uid), { verificationStatus: status, updatedAt: serverTimestamp() }, { merge: true });
  });

export const cancelRide = (rideId, note) =>
  act("cancel_ride", "ride", rideId, note, (b) =>
    b.update(adminDoc("rides", rideId), { status: "cancelled", cancelReason: note || "Cancelled by an administrator", cancelledAt: serverTimestamp(), updatedAt: serverTimestamp() }));

export const updateReport = (reportId, status, adminNote) =>
  act(`report_${status}`, "report", reportId, adminNote, (b) => b.update(adminDoc("reports", reportId), { status, adminNote, updatedAt: serverTimestamp() }));

export const deleteReview = (reviewId, note) => act("delete_review", "review", reviewId, note, (b) => b.delete(adminDoc("reviews", reviewId)));
