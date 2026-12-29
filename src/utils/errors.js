const MESSAGES = {
  "permission-denied": "You don't have permission to do that. If this is a new setup, deploy firestore.rules.",
  unavailable: "Can't reach the server. Check your connection and try again.",
  "failed-precondition": "A database index is missing. Deploy firestore.indexes.json.",
  "resource-exhausted": "The database quota for today has been used up.",
  unauthenticated: "Your session expired. Please sign in again.",
  "auth/invalid-credential": "Incorrect email or password.",
  "auth/email-already-in-use": "An account with this email already exists.",
  "auth/weak-password": "Choose a stronger password (at least 8 characters).",
  "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
  "auth/network-request-failed": "Network error. Check your connection.",
  "auth/popup-closed-by-user": "Google sign-in was cancelled.",
  "auth/popup-blocked": "Your browser blocked the Google sign-in window. Allow pop-ups and retry.",
  "auth/unauthorized-domain": "This domain isn't authorised in Firebase Authentication settings.",
  "auth/user-disabled": "This account has been disabled.",
  "auth/user-token-expired": "Your session expired. Please sign in again.",
};
export const errorMessage = (error) => MESSAGES[error?.code] || error?.message || "Something went wrong.";
