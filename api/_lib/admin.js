import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { httpError } from "./http.js";

/** Privileged Firestore access; only for server-verified payment writes. */
export function adminDb() {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) throw httpError(503, "Server database access is not configured.");
  if (!getApps().length) initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
  return getFirestore();
}
