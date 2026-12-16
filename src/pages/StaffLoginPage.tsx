import "./LoginPage.css";
import "./StaffLoginPage.css";
import { useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useBackend } from "../context/BackendContext";
import { supabase } from "../services/supabase";

export default function StaffLoginPage() {
  const { session, staffAccess, recovering } = useBackend();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);
  const signedIn = Boolean(session && !session.user.is_anonymous);

  async function run(action: () => Promise<{ error: Error | null }>) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await action();
      if (result.error) setError(result.error.message);
    } catch {
      setError("Could not access staff sign-in. Try again.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  if (recovering) return <Navigate to="/reset-password" replace />;
  if (signedIn && staffAccess === "allowed") return <Navigate to="/admin/orders" replace />;

  return <main className="staff-signin">
    <section className="staff-signin-card" aria-labelledby="staff-signin-title">
      <header className="staff-signin-header">
        <Link className="staff-signin-brand" to="/">Servezy<span>.</span></Link>
        <h1 id="staff-signin-title">Restaurant staff sign-in</h1>
        <p>Sign in to manage orders, kitchen updates and your menu.</p>
      </header>
      {error && <p className="account-notice" role="alert">{error}</p>}
      {session === undefined || (signedIn && staffAccess === "loading") ? <p role="status">Checking staff access…</p>
        : signedIn ? <>
          <p role="status">{staffAccess === "error" ? "Could not check staff access. Refresh to try again." : "This account does not have staff access."}</p>
          <button type="button" className="staff-signin-primary" disabled={busy} onClick={() => void run(() => supabase.auth.signOut())}>Sign out to switch accounts</button>
        </> : <form onSubmit={(event) => {
          event.preventDefault();
          void run(() => supabase.auth.signInWithPassword({ email: email.trim(), password }));
        }}>
          <label htmlFor="staff-email">Staff email</label>
          <input id="staff-email" type="email" autoComplete="username" value={email} required onChange={(event) => setEmail(event.target.value)} />
          <div className="staff-signin-password-label">
            <label htmlFor="staff-password">Password</label>
            <Link to="/login?mode=forgot">Forgot password?</Link>
          </div>
          <div className="staff-signin-password">
            <input id="staff-password" type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} required onChange={(event) => setPassword(event.target.value)} />
            <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((value) => !value)}>{showPassword ? "Hide" : "Show"}</button>
          </div>
          <button className="staff-signin-primary" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
          <button type="button" className="staff-signin-google" disabled={busy} onClick={() => void run(() => {
            try { sessionStorage.setItem("servezy-staff-auth-until", String(Date.now() + 10 * 60_000)); } catch { /* Customer account still links to staff tools. */ }
            return supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: new URL("/login", window.location.origin).href } });
          })}><span className="staff-google-label"><img src="/google-signin.svg" alt="" width="18" height="18" />Continue with Google</span></button>
        </form>}
      <Link className="staff-signin-back" to="/">← Back to Servezy</Link>
    </section>
  </main>;
}
