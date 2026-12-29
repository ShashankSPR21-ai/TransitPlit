// Chat, contacts, live location, reviews, reports and manual payment records.
import {
  addDoc, collection, collectionGroup, deleteDoc, doc, limitToLast, orderBy, query, serverTimestamp, setDoc, updateDoc, where,
} from "firebase/firestore";
import { db } from "../firebase/config";

export const messagesQuery = (rideId) => query(collection(db, "rides", rideId, "messages"), orderBy("createdAt", "asc"), limitToLast(200));
export const sendMessage = (rideId, user, name, text) =>
  addDoc(collection(db, "rides", rideId, "messages"), { senderId: user.uid, senderName: name, text: text.trim().slice(0, 1000), createdAt: serverTimestamp() });

export const contactsQuery = (rideId) => collection(db, "rides", rideId, "contacts");
/** Copies the contact details a user chose to share, visible only to ride participants. */
export const publishContact = (rideId, uid, profile, name) =>
  setDoc(doc(db, "rides", rideId, "contacts", uid), {
    uid, name, phone: profile.sharePhone === false ? "" : profile.phone || "", upiId: profile.upiId || "", updatedAt: serverTimestamp(),
  });

export const locationRef = (rideId) => doc(db, "rides", rideId, "location", "current");
export const writeLocation = (rideId, uid, fix) =>
  setDoc(locationRef(rideId), { uid, lat: fix.lat, lng: fix.lng, accuracy: Math.round(fix.accuracy || 0), updatedAt: serverTimestamp() });
export const clearLocation = (rideId) => deleteDoc(locationRef(rideId));

export const reviewsForQuery = (uid) => query(collection(db, "reviews"), where("revieweeId", "==", uid));
export const reviewsByQuery = (uid) => query(collection(db, "reviews"), where("reviewerId", "==", uid));
export const submitReview = ({ rideId, reviewerId, reviewerName, revieweeId, rating, text }) =>
  // Deterministic ID: a second review for the same ride/reviewer/person is rejected by the rules.
  setDoc(doc(db, "reviews", `${rideId}_${reviewerId}_${revieweeId}`), {
    rideId, reviewerId, reviewerName, revieweeId, rating: Number(rating), text: text.trim().slice(0, 600), createdAt: serverTimestamp(),
  });

export const myReportsQuery = (uid) => query(collection(db, "reports"), where("reporterId", "==", uid));
export const submitReport = ({ reporterId, targetType, targetId, rideId = "", reason, details }) =>
  addDoc(collection(db, "reports"), {
    reporterId, targetType, targetId, rideId, reason, details: details.trim().slice(0, 1000), status: "open", createdAt: serverTimestamp(),
  });

export const ridePaymentsQuery = (rideId) => collection(db, "rides", rideId, "payments");
export const myPaymentRef = (rideId, uid) => doc(db, "rides", rideId, "payments", uid);
export const paidByMeQuery = (uid) => query(collectionGroup(db, "payments"), where("payerUid", "==", uid));
export const paidToMeQuery = (uid) => query(collectionGroup(db, "payments"), where("hostUid", "==", uid));
/** Records a rider's claim of payment. Only the host (or a verified gateway) confirms it. */
export const submitPayment = ({ rideId, payerUid, payerName, hostUid, amount, reference }) =>
  setDoc(myPaymentRef(rideId, payerUid), {
    rideId, payerUid, payerName, hostUid, amount: Number(amount), method: "upi", reference: reference.trim().slice(0, 60), status: "submitted", updatedAt: serverTimestamp(),
  });
export const reviewPayment = (rideId, payerUid, status) => updateDoc(myPaymentRef(rideId, payerUid), { status, updatedAt: serverTimestamp() });
