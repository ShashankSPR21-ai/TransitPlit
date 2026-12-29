import { doc, getDoc, serverTimestamp, setDoc, writeBatch } from "firebase/firestore";
import { db } from "../firebase/config";

export const publicProfileRef = (uid) => doc(db, "publicProfiles", uid);
export const verificationRef = (uid) => doc(db, "verifications", uid);

/** Creates missing profile documents; also migrates accounts from the previous version. */
export async function ensureProfile(user, extra = {}) {
  const userRef = doc(db, "users", user.uid);
  const [snap, pub] = await Promise.all([getDoc(userRef), getDoc(publicProfileRef(user.uid))]);
  const previous = snap.data() || {};
  const name = String(extra.name || previous.name || user.displayName || "Commuter").slice(0, 80);
  if (!snap.exists()) {
    await setDoc(userRef, {
      uid: user.uid, name, email: user.email || "", phone: extra.phone || "", upiId: "", sharePhone: true,
      role: extra.role || "general", emailVerified: user.emailVerified, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
  } else if (user.emailVerified && !previous.emailVerified) {
    await setDoc(userRef, { emailVerified: true, updatedAt: serverTimestamp() }, { merge: true });
  }
  if (!pub.exists()) {
    await setDoc(publicProfileRef(user.uid), {
      uid: user.uid, name, userType: previous.role || extra.role || "general", photo: "", verificationStatus: "not_submitted", updatedAt: serverTimestamp(),
    });
  }
}

export async function saveProfile(uid, { name, phone, upiId, sharePhone, role, emergencyContacts, photo }) {
  const batch = writeBatch(db);
  batch.set(doc(db, "users", uid), { name, phone, upiId, sharePhone, role, emergencyContacts, updatedAt: serverTimestamp() }, { merge: true });
  batch.set(publicProfileRef(uid), { name, userType: role, photo, updatedAt: serverTimestamp() }, { merge: true });
  await batch.commit();
}

export async function submitVerification(uid, { type, institution, institutionEmail }) {
  const batch = writeBatch(db);
  batch.set(verificationRef(uid), {
    uid, type, institution: institution.trim().slice(0, 120), institutionEmail: institutionEmail.trim().slice(0, 120),
    status: "pending", submittedAt: serverTimestamp(),
  });
  batch.set(publicProfileRef(uid), { verificationStatus: "pending", updatedAt: serverTimestamp() }, { merge: true });
  await batch.commit();
}
