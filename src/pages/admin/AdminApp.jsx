import { useEffect, useState } from "react";
import { Link, NavLink, Route, Routes } from "react-router-dom";
import { onAuthStateChanged, signInWithEmailAndPassword, signInWithPopup, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { adminAuth, adminDb, googleProvider } from "../../firebase/config";
import { Field, Spinner } from "../../components/ui";
import { errorMessage } from "../../utils/errors";
import { Overview, Users, Verifications, Rides, Reports, Logs } from "./panels";

const NAV = [["", "Overview"], ["users", "Users"], ["verifications", "Verifications"], ["rides", "Rides"], ["reports", "Safety reports"], ["logs", "Audit log"]];

function Login({ denied }) {
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async (fn) => { setBusy(true); setError(""); try { await fn(); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); } };
  return (
    <div className="center-screen admin-login">
      <div className="card stack auth-card">
        <h1>Admin console</h1>
        {denied && <div className="alert alert-danger" role="alert">{denied} is not an administrator. <button type="button" className="btn-link" onClick={() => signOut(adminAuth)}>Sign out</button></div>}
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        <form className="stack" onSubmit={(e) => { e.preventDefault(); run(() => signInWithEmailAndPassword(adminAuth, form.email.trim(), form.password)); }}>
          <Field label="Admin email"><input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          <Field label="Password"><input type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
          <button className="btn btn-primary" disabled={busy}>Sign in to admin</button>
        </form>
        <button type="button" className="btn btn-outline" disabled={busy} onClick={() => run(() => signInWithPopup(adminAuth, googleProvider))}>Sign in with Google</button>
        <Link to="/" className="btn-link">Back to TransitSplit</Link>
      </div>
    </div>
  );
}

export default function AdminApp() {
  const [state, setState] = useState({ loading: true });
  useEffect(() => onAuthStateChanged(adminAuth, async (user) => {
    if (!user) { setState({}); return; }
    setState({ loading: true });
    // The UI check is convenience only; firestore.rules enforces admin access.
    const isAdmin = await getDoc(doc(adminDb, "admins", user.uid)).then((s) => s.exists() && user.emailVerified, () => false);
    setState({ user, isAdmin });
  }), []);

  if (state.loading) return <Spinner />;
  if (!state.isAdmin) return <Login denied={state.user?.email} />;
  return (
    <div className="admin">
      <header className="admin-head"><strong>TransitSplit Admin</strong><span className="spacer" /><small>{state.user.email}</small><button type="button" className="btn btn-outline" onClick={() => signOut(adminAuth)}>Sign out</button></header>
      <nav className="admin-nav">{NAV.map(([to, label]) => <NavLink key={to} to={`/admin/${to}`} end={!to}>{label}</NavLink>)}</nav>
      <main className="page">
        <Routes>
          <Route index element={<Overview />} />
          <Route path="users" element={<Users />} />
          <Route path="verifications" element={<Verifications />} />
          <Route path="rides" element={<Rides />} />
          <Route path="reports" element={<Reports />} />
          <Route path="logs" element={<Logs />} />
        </Routes>
      </main>
    </div>
  );
}
