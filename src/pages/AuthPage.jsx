import { useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { createUserWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, updateProfile } from "firebase/auth";
import { auth, googleProvider } from "../firebase/config";
import { useAuth } from "../context/auth";
import { Field, Tabs } from "../components/ui";
import { errorMessage } from "../utils/errors";

export default function AuthPage() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const switchMode = (m) => { setMode(m); setError(""); setMessage(""); };

  if (!loading && user && !busy) return <Navigate to={location.state?.from || "/"} replace />;

  const run = async (fn) => {
    setBusy(true); setError(""); setMessage("");
    try { await fn(); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  };
  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      const email = form.email.trim();
      if (mode === "forgot") {
        await sendPasswordResetEmail(auth, email);
        setMessage("If an account exists for that email, a reset link is on its way.");
      } else if (mode === "signup") {
        const { user: created } = await createUserWithEmailAndPassword(auth, email, form.password);
        await updateProfile(created, { displayName: form.name.trim() });
        await sendEmailVerification(created);
      } else await signInWithEmailAndPassword(auth, email, form.password);
    });
  };

  return (
    <div className="auth">
      <section className="auth-hero">
        <img src="/icons/icon-192.png" alt="" />
        <h1>TransitSplit</h1>
        <p>Share the ride, split the fare. Verified co-riders, real road routes and live trip tracking.</p>
      </section>
      <div className="card stack auth-card">
        {mode === "forgot" ? <h2>Reset password</h2> : <Tabs items={[["login", "Sign in"], ["signup", "Create account"]]} value={mode} onChange={switchMode} />}
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {message && <div className="alert alert-success" role="status">{message}</div>}
        <form className="stack" onSubmit={submit}>
          {mode === "signup" && <Field label="Full name"><input required minLength={2} maxLength={80} autoComplete="name" value={form.name} onChange={set("name")} /></Field>}
          <Field label="Email"><input type="email" required autoComplete="email" value={form.email} onChange={set("email")} /></Field>
          {mode !== "forgot" && <Field label="Password" hint={mode === "signup" ? "At least 8 characters" : ""}><input type="password" required minLength={mode === "signup" ? 8 : 6} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={form.password} onChange={set("password")} /></Field>}
          <button className="btn btn-primary" disabled={busy}>{busy ? "Please wait…" : { login: "Sign in", signup: "Create account", forgot: "Send reset link" }[mode]}</button>
        </form>
        {mode === "login" && <button type="button" className="btn-link" onClick={() => switchMode("forgot")}>Forgot password?</button>}
        {mode === "forgot" ? <button type="button" className="btn-link" onClick={() => switchMode("login")}>Back to sign in</button> : (
          <><div className="divider">or</div><button type="button" className="btn btn-outline" disabled={busy} onClick={() => run(() => signInWithPopup(auth, googleProvider))}><strong>G</strong> Continue with Google</button></>
        )}
      </div>
    </div>
  );
}
