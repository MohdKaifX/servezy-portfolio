
import { useNavigate } from "react-router-dom";
import "./Hero.css";
import { useBackend } from "../../context/BackendContext";

function Hero() {
  const navigate = useNavigate();
  const { dishes, menuState } = useBackend();

  return (
    <section className="hero">
      <div className="hero-content">
        <span className="hero-tag">
          <span className="tag-dot"></span>
          Fresh Food, Happy Mood
        </span>

        <h1>
          Taste the
          <br />
          <span>Happiness.</span>
          <br />
          Ready for Pickup.
        </h1>

        <p>
          Craving something delicious? Explore a world of
          irresistible flavours, freshly prepared meals and
          delightful food for counter pickup or takeaway.
        </p>

        <div className="hero-buttons">
          <button
            className="order-btn"
            onClick={() => navigate("/menu")}
          >
            Order Now <span>→</span>
          </button>
        </div>

        <div className="hero-info">
          <div className="hero-stat">
            <h3>{menuState === "ready" ? dishes.length : "—"}</h3>
            <span>Food Choices</span>
          </div>

          <div className="hero-stat">
            <h3>QR</h3>
            <span>Counter ordering</span>
          </div>

          <div className="hero-stat">
            <h3>Pickup</h3>
            <span>Pay at counter</span>
          </div>
        </div>
      </div>

      <div className="hero-visual">
        <div className="hero-image-bg"></div>

        <img
          className="hero-food-image"
          fetchPriority="high"
          sizes="(max-width: 768px) 88vw, 44vw"
          srcSet={[400, 640, 800, 1000].map(width =>
            `https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=${width}&auto=format&fit=crop&q=80 ${width}w`
          ).join(", ")}
          src="https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=1000&auto=format&fit=crop&q=85"
          alt="Fresh and delicious cheeseburger"
        />

        <div className="floating-card rating-card">
          <div className="rating-icon">★</div>
          <div>
            <strong>Browse the menu</strong>
            <p>Find your favourites</p>
          </div>
        </div>

        <div className="floating-card delivery-card">
          <div className="delivery-icon">🍽️</div>
          <div>
            <strong>Counter Pickup</strong>
            <p>Scan the counter QR</p>
          </div>
        </div>

        <div className="hero-image-label">
          <span>Freshly prepared</span>
          <strong>Made with love ❤️</strong>
        </div>
      </div>
    </section>
  );
}

export default Hero;
