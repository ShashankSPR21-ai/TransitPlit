import { addDoc, collection, deleteDoc, doc, limit, orderBy, query, serverTimestamp, updateDoc, where, writeBatch } from "firebase/firestore";
import { db } from "../firebase/config";

/** Best-effort: a failed notification must never undo the action that caused it. */
export async function notify(userId, { type, rideId, actorId, title, body = "" }) {
  if (!userId || userId === actorId) return;
  try {
    await addDoc(collection(db, "notifications"), {
      userId, type, rideId, actorId, title: title.slice(0, 120), body: body.slice(0, 300), read: false, createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn("Notification not sent:", error.code);
  }
}

export const notifyMany = (ids, payload) => Promise.all(ids.map((id) => notify(id, payload)));
export const myNotificationsQuery = (uid) => query(collection(db, "notifications"), where("userId", "==", uid), orderBy("createdAt", "desc"), limit(50));
export const markRead = (id) => updateDoc(doc(db, "notifications", id), { read: true });
export const removeNotification = (id) => deleteDoc(doc(db, "notifications", id));
export async function markAllRead(items) {
  const batch = writeBatch(db);
  items.filter((n) => !n.read).forEach((n) => batch.update(doc(db, "notifications", n.id), { read: true }));
  await batch.commit();
}
