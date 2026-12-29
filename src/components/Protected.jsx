import { useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/auth";
import { ErrorState, Spinner } from "./ui";
import { errorMessage } from "../utils/errors";
import VerifyEmail from "./VerifyEmail";

export default function Protected() {
  const { user, verified, loading, disabled, userProfile, profileError, logout } = useAuth();
  const location = useLocation();
  // Remember a sign-in so that signing out doesn't send the next person to the same page.
  const [wasSignedIn, setWasSignedIn] = useState(false);
  if (user && !wasSignedIn) setWasSignedIn(true);
  if (loading) return <Spinner label="Restoring your session…" />;
  if (!user) return <Navigate to="/auth" replace state={wasSignedIn ? null : { from: location.pathname + location.search }} />;
  if (!verified) return <VerifyEmail />;
  if (disabled) return <div className="center-screen"><ErrorState message="This account has been disabled by an administrator." /><button type="button" className="btn btn-outline" onClick={logout}>Sign out</button></div>;
  if (!userProfile) {
    return profileError
      ? <div className="center-screen"><ErrorState message={errorMessage(profileError)} onRetry={() => window.location.reload()} /><button type="button" className="btn btn-outline" onClick={logout}>Sign out</button></div>
      : <Spinner label="Loading your profile…" />;
  }
  return <Outlet />;
}
