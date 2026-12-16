
import { Link } from "react-router-dom";
import "./Footer.css";

function Footer() {
  return (
    <footer className="footer">
      <div className="footer-container">
        <div className="footer-brand">
          <Link to="/" className="footer-logo">
            Servezy<span>.</span>
          </Link>

          <p>
            Discover delicious food and enjoy a simple,
            convenient and delightful ordering experience.
          </p>

          <div className="footer-socials">
            <a href="https://www.instagram.com/iblam3kaif/" target="_blank" rel="noreferrer">
              Instagram
            </a>
            <a href="https://www.facebook.com/" target="_blank" rel="noreferrer">
              Facebook
            </a>
            <a href="https://www.linkedin.com/in/mohd-kaif-b428162ba/" target="_blank" rel="noreferrer">
              LinkedIn
            </a>
          </div>
        </div>

        <div className="footer-links">
          <h3>Quick Links</h3>
          <Link to="/">Home</Link>
          <Link to="/menu">Menu</Link>
          <Link to="/about">About Us</Link>
          <Link to="/contact">Contact</Link>
        </div>

        <div className="footer-links">
          <h3>Our Services</h3>
          <Link to="/menu">Food Ordering</Link>
          <Link to="/menu">Explore Menu</Link>
          <Link to="/menu">Popular Dishes</Link>
          <Link to="/about">About Servezy</Link>
        </div>

        <div className="footer-contact">
          <h3>Contact Us</h3>
          <a href="mailto:support@servezy.com">✉ support@servezy.com</a>
          <a href="tel:+919876543210">☎ +91 98765 43210</a>
          <p>⌖ India</p>
        </div>
      </div>

      <div className="footer-bottom">
        <p>© 2026 Servezy. All rights reserved.</p>
        <p>Made with ❤️ for food lovers.</p>
      </div>
    </footer>
  );
}

export default Footer;
