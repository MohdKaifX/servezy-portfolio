
import { useRef, useState } from "react";
import { useCart } from "../../context/CartContext";
import { useNavigate, Link, NavLink } from "react-router-dom";
import "./Navbar.css";
import { useBackend } from "../../context/BackendContext";
import { supabase } from "../../services/supabase";
import AccountAvatar from "./AccountAvatar";

function Navbar() {
  const { session } = useBackend();
  const signedIn = Boolean(session && !session.user.is_anonymous);
  const { totalItems } = useCart();
  const navigate = useNavigate();
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === "dark");
  function toggleTheme() {
    const theme = dark ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    setDark(!dark);
    try { localStorage.setItem("servezy-theme", theme); } catch { /* Session only */ }
  }
  const [menuOpen, setMenuOpen] = useState(false);

  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const signOutPending = useRef(false);

  const closeMenu = () => {
    setMenuOpen(false);
    setSignOutError("");
  };

  async function signOut() {
    if (signOutPending.current) return;
    signOutPending.current = true;
    setSigningOut(true);
    setSignOutError("");
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      closeMenu();
      navigate("/", { replace: true });
    } catch {
      setSignOutError("Could not sign out. Try again.");
    } finally {
      signOutPending.current = false;
      setSigningOut(false);
    }
  }

  return (
    <nav className="navbar">
      <h2
        className="navbar-logo"
        onClick={() => {
          navigate("/");
          closeMenu();
        }}
      >
        Servezy<span>.</span>
      </h2>

      <div id="servezy-nav-links" className={`navbar-links ${menuOpen ? "show" : ""}`}>
        <NavLink to="/" onClick={closeMenu}>Home</NavLink>
        <NavLink to="/menu" onClick={closeMenu}>Menu</NavLink>
        <Link to="/menu?favourites=1" onClick={closeMenu}>Favourites <span aria-hidden="true">♥</span></Link>
        <NavLink to="/about" onClick={closeMenu}>About</NavLink>
        <NavLink to="/contact" onClick={closeMenu}>Contact</NavLink>
        {signedIn && <section className="navbar-mobile-account" aria-label="Account">
          <h2>Account</h2>
          <NavLink to="/orders" onClick={closeMenu}>My Orders</NavLink>
          <NavLink to="/profile" onClick={closeMenu}>My Profile</NavLink>
          <button type="button" disabled={signingOut} onClick={() => void signOut()}>
            {signingOut ? "Signing out…" : "Sign Out"}
          </button>
          {signOutError && <p role="alert">{signOutError}</p>}
        </section>}
      </div>

      <div className="navbar-actions">
        <button type="button" className="theme-switch" aria-label="Dark mode" title="Dark mode"
          aria-pressed={dark} onClick={toggleTheme}>{dark ? "☀" : "☾"}</button>
        <button
          className="cart-button"
          onClick={() => {
            navigate("/cart");
            closeMenu();
          }}
        >
          🛒 Cart <span>({totalItems})</span>
        </button>

        <button
          className={signedIn ? "login-button navbar-profile-button" : "login-button"}
          aria-label={signedIn ? "Account" : undefined}
          onClick={() => {
            navigate("/login");
            closeMenu();
          }}
        >
          {signedIn ? <>
            <AccountAvatar className="navbar-profile-avatar" />
            <span className="navbar-profile-label">Account</span>
          </> : "Login"}
        </button>

        <button
          className="menu-toggle"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle navigation menu"
          aria-expanded={menuOpen}
          aria-controls="servezy-nav-links"
        >
          {menuOpen ? "✕" : "☰"}
        </button>
      </div>
    </nav>
  );
}

export default Navbar;
