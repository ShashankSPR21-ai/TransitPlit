import { useState } from "react";
import { sendEmailVerification } from "firebase/auth";
import { MailCheck } from "lucide-react";
import { useAuth } from "../context/auth";
import { useToast } from "../context/toast";
import { errorMessage } from "../utils/errors";

export default function VerifyEmail() {
  const { user, reloadUser, logout } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = async (fn) => { setBusy(true); try { await fn(); } catch (e) { toast(errorMessage(e), "error"); } finally { setBusy(false); } };
  return (
    <div className="center-screen">
      <div className="card stack center">
        <MailCheck size={40} className="accent" />
        <h1>Verify your email</h1>
        <p>We need to confirm <strong>{user.email}</strong> before you can use TransitSplit. Open the link we emailed you (check spam too).</p>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => run(async () => { if (!(await reloadUser())) toast("Not verified yet.", "warning"); })}>I've verified, continue</button>
        <button type="button" className="btn btn-outline" disabled={busy} onClick={() => run(async () => { await sendEmailVerification(user); toast("Verification email sent."); })}>Resend email</button>
        <button type="button" className="btn-link" onClick={logout}>Use a different account</button>
      </div>
    </div>
  );
}
