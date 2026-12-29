import { useCallback, useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "../firebase/config";
import { ensureProfile } from "../services/users";
import { AuthContext } from "./auth";

export function AuthProvider({ children }) {
  const [session, setSession] = useState({ loading: true, user: null, verified: false });
  const [docs, setDocs] = useState({ uid: null });

  useEffect(() => onAuthStateChanged(auth, (user) => setSession({ loading: false, user, verified: Boolean(user?.emailVerified) })), []);

  const { user, verified } = session;

  useEffect(() => {
    if (!user || !verified) return undefined;
    const uid = user.uid;
    const merge = (patch) => setDocs((d) => (d.uid === uid ? { ...d, ...patch } : { uid, ...patch }));
    const fail = (error) => merge({ error });
    ensureProfile(user).catch(fail);
    const offs = [
      onSnapshot(doc(db, "users", uid), (s) => merge({ profile: s.data() }), fail),
      onSnapshot(doc(db, "publicProfiles", uid), (s) => merge({ publicProfile: s.data() }), fail),
      onSnapshot(doc(db, "accountStatus", uid), (s) => merge({ disabled: Boolean(s.data()?.disabled) }), fail),
    ];
    return () => offs.forEach((off) => off());
  }, [user, verified]);

  /** Re-checks email verification and refreshes the ID token the rules read. */
  const reloadUser = useCallback(async () => {
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    const current = auth.currentUser;
    setSession({ loading: false, user: current, verified: current.emailVerified });
    return current.emailVerified;
  }, []);

  const mine = user && docs.uid === user.uid ? docs : {};
  const userProfile = mine.profile || null;
  const publicProfile = mine.publicProfile || null;
  const displayName = publicProfile?.name || userProfile?.name || user?.displayName || "Commuter";

  return (
    <AuthContext.Provider value={{
      user, verified, loading: session.loading, userProfile, publicProfile, displayName,
      profileError: mine.error, disabled: mine.disabled, reloadUser, logout: () => signOut(auth),
    }}>
      {children}
    </AuthContext.Provider>
  );
}
