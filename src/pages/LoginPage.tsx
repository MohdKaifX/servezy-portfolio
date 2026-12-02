
import "./LoginPage.css";
import AccountAvatar from "../components/common/AccountAvatar";
import { useEffect, useRef, useState } from "react";
import { useBackend } from "../context/BackendContext";
import { supabase } from "../services/supabase";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";

function LoginPage({ recoveryPage = false }: { recoveryPage?: boolean }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const counterIntentKey = "servezy-counter-auth-until";
  const nextParam = params.get("next");
  const [counterCallback] = useState(() => {
    if (recoveryPage || nextParam || params.has("mode")) return false;
    try { return Number(localStorage.getItem(counterIntentKey)) > Date.now(); } catch { return false; }
  });
  const counterLogin = nextParam === "counter" || counterCallback;
  const next = counterLogin ? "/menu?counter=1" : nextParam === "checkout" ? "/checkout" : "/orders";
  const { session, staffAccess, recovering, finishRecovery } = useBackend();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const returnUrl = new URL("/login", window.location.origin);
  if (next === "/checkout") returnUrl.searchParams.set("next", "checkout");

  function rememberCounterReturn() {
    if (counterLogin) {
      try { localStorage.setItem(counterIntentKey, String(Date.now() + 30 * 60_000)); } catch { /* Same-tab sign-in still works. */ }
    }
  }

  useEffect(() => {
    if (counterLogin && session && !session.user.is_anonymous && !recovering) {
      try { localStorage.removeItem(counterIntentKey); } catch { /* Storage may be disabled. */ }
    }
  }, [counterLogin, session, recovering]);

  async function runAuth(action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setMessage("");
    try {
      await action();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Authentication failed. Please try again.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const [isLogin, setIsLogin] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(params.get("mode") === "forgot");

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const resetForm = () => {
    setFormData({
      name: "",
      email: "",
      password: "",
    });
    setShowForgotPassword(false);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void runAuth(async () => {
      const email = formData.email.trim();
      const password = formData.password;
      if (showForgotPassword) {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: new URL("/reset-password", window.location.origin).href,
        });
        if (error) throw error;
        setMessage("If an account exists for this email, a reset link is on its way.");
        return;
      }
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        rememberCounterReturn();
        const { data, error } = await supabase.auth.signUp({
          email, password,
          options: { emailRedirectTo: returnUrl.href, data: { full_name: formData.name.trim() } },
        });
        if (error) throw error;
        if (!data.session) {
          setMessage("Check your email for your confirmation link.");
          return;
        }
      }
      navigate(next, { replace: true });
    });
  };

  const handleGoogleLogin = () => void runAuth(async () => {
    rememberCounterReturn();
    const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: returnUrl.href } });
    if (error) throw error;
  });

  if (session === undefined) return <main className="login-page"><p role="status">Checking your session…</p></main>;

  if (recovering && session) return <main className="login-page"><div className="login-card account-card">
    <h1>Set a new password</h1>
    <form onSubmit={(event) => {
      event.preventDefault();
      void runAuth(async () => {
        const { error } = await supabase.auth.updateUser({ password: formData.password });
        if (error) throw error;
        finishRecovery();
        navigate(next, { replace: true });
      });
    }}>
      <label htmlFor="new-password">New password</label>
      <input id="new-password" name="password" autoComplete="new-password" type="password" minLength={6} required value={formData.password} onChange={handleChange} />
      <button className="login-submit-btn" disabled={busy}>Save Password</button>
    </form>
    {message && <p className="account-notice" role="status">{message}</p>}
  </div></main>;

  if (recoveryPage) return <main className="login-page"><div className="login-card account-card">
    <h1>Reset link unavailable</h1>
    <p className="account-notice">Request a new link if this link expired or has already been used.</p>
    <button className="login-home-btn" onClick={() => navigate("/login?mode=forgot", { replace: true })}>Request a New Link</button>
  </div></main>;

  if (counterLogin && session && !session.user.is_anonymous && !showForgotPassword) return <Navigate to={next} replace />;

  if (session && !session.user.is_anonymous && !showForgotPassword) return <main className="login-page"><div className="login-card account-card account-hub">
    <header className="account-hub-heading">
      <AccountAvatar className="account-avatar" />
      <div><h1>Your Account</h1>{(session.user.email || session.user.phone) && <p>{session.user.email || session.user.phone}</p>}</div>
    </header>
    <div className="account-links" role="navigation" aria-label="Account options">
      {next === "/checkout" && <Link to={next}><div><strong>Continue to Checkout</strong><small>Return to your cart checkout</small></div></Link>}
      <Link to="/orders"><div><strong>My Orders</strong><small>View bills and track pickup status</small></div></Link>
      <Link to="/profile"><div><strong>My Profile</strong><small>Manage your name and profile photo</small></div></Link>
      {staffAccess === "allowed" && <Link to="/admin/orders"><div><strong>Restaurant Admin</strong><small>Manage orders and the restaurant menu</small></div></Link>}
    </div>
    <button className="account-sign-out" type="button" disabled={busy} onClick={() => void runAuth(async () => {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      resetForm();
      navigate("/", { replace: true });
    })}>{busy ? "Signing out…" : "Sign Out"}</button>
    {message && <p role="status">{message}</p>}
  </div></main>;

  return (
    <main className="login-page">
      <div className="login-card">
        <div className="login-brand" onClick={() => navigate("/")}>
          Servezy<span>.</span>
        </div>

        <div className="login-heading">
          <span>
            {showForgotPassword
              ? "ACCOUNT RECOVERY"
              : isLogin
                ? (counterLogin ? "COUNTER ORDERING" : "WELCOME BACK")
                : "JOIN SERVEZY"}
          </span>

          <h1>
            {showForgotPassword
              ? "Forgot Password?"
              : isLogin
                ? "Welcome Back!"
                : "Create Account"}
          </h1>

          <p>
            {showForgotPassword
              ? "Enter your email address to reset your password."
              : isLogin
                ? "Login to continue your delicious journey."
                : "Create your account and discover delicious food."}
          </p>
        </div>

        {message && <p className="account-notice" role="status">{message}</p>}
        <form onSubmit={handleSubmit}>
          {showForgotPassword ? (
            <>
              <label htmlFor="reset-email">Email Address</label>
              <input
                id="reset-email"
                type="email"
                name="email"
                placeholder="Enter your registered email"
                value={formData.email}
                onChange={handleChange}
                required
              />

              <button type="submit" disabled={busy} className="login-submit-btn">
                Send Reset Link <span>→</span>
              </button>
            </>
          ) : (
            <>
              {!isLogin && (
                <>
                  <label htmlFor="name">Full Name</label>
                  <input
                    id="name"
                    type="text"
                    name="name"
                    placeholder="Enter your full name"
                    value={formData.name}
                    onChange={handleChange}
                    minLength={3}
                    required
                  />
                </>
              )}

              <label htmlFor="email">Email Address</label>
              <input
                id="email"
                type="email"
                name="email"
                placeholder="Enter your email"
                value={formData.email}
                onChange={handleChange}
                required
              />

              <label htmlFor="password">Password</label>
              <div className="login-password-input">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  placeholder="Enter your password"
                  value={formData.password}
                  onChange={handleChange}
                  minLength={6}
                  required
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>

              {isLogin && (
                <div className="login-options">
                  <label className="login-remember">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                    />
                    <span>Remember me</span>
                  </label>

                  <button
                    type="button"
                    className="login-forgot-btn"
                    onClick={() => setShowForgotPassword(true)}
                  >
                    Forgot Password?
                  </button>
                </div>
              )}

              <div className="login-extra">
                <span>🔒 Secure Login</span>
                <span>Your details are protected</span>
              </div>

              <button type="submit" disabled={busy} className="login-submit-btn">
                {isLogin ? "Login to Your Account" : "Create My Account"}
                <span>→</span>
              </button>

              <div className="login-divider">
                <span>OR CONTINUE WITH</span>
              </div>

              <button
                type="button"
                className="login-google-btn"
                disabled={busy}
                onClick={handleGoogleLogin}
              >
                <span className="login-google-icon">G</span>
                Continue with Google
              </button>
            </>
          )}
        </form>

        {showForgotPassword ? (
          <div className="login-switch">
            Remember your password?
            <button
              type="button"
              onClick={() => {
                setShowForgotPassword(false);
                setFormData({ ...formData, email: "" });
              }}
            >
              Back to Login
            </button>
          </div>
        ) : (
          <div className="login-switch">
            {isLogin
              ? "Don't have an account?"
              : "Already have an account?"}

            <button
              type="button"
              onClick={() => {
                setIsLogin(!isLogin);
                resetForm();
              }}
            >
              {isLogin ? "Sign Up" : "Login"}
            </button>
          </div>
        )}

        <button
          type="button"
          className="login-home-btn"
          onClick={() => navigate("/")}
        >
          ← Back to Home
        </button>
      </div>
    </main>
  );
}

export default LoginPage;
