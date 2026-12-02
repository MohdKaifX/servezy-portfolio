
import "./AboutPage.css";
import { useNavigate } from "react-router-dom";

function AboutPage() {
  const navigate = useNavigate();

  return (
    <main className="about-page">
      <section className="about-page-hero">
        <div className="about-page-content">
          <span className="about-page-label">OUR STORY</span>

          <h1>
            Bringing People Together
            <span> Through Great Food.</span>
          </h1>

          <p>
            At Servezy, we believe great food creates great moments.
            Our mission is to make delicious food accessible, ordering
            effortless, and every meal memorable.
          </p>

          <button onClick={() => navigate("/menu")}>
            Explore Our Menu <span>→</span>
          </button>
        </div>

        <div className="about-page-image">
          <img
            src="https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=1000&auto=format&fit=crop&q=85"
            alt="Freshly prepared delicious food"
          />
          <div className="about-image-badge">
            <span>❤️</span>
            <div>
              <strong>Made with Love</strong>
              <small>Freshness in every bite</small>
            </div>
          </div>
        </div>
      </section>

      <section className="about-mission">
        <span>WHAT DRIVES US</span>
        <h2>More Than Just a Food Ordering Platform</h2>
        <p>
          We bring together convenience, quality, and a passion for
          good food to create a better food ordering experience.
        </p>

        <div className="about-mission-grid">
          <div className="mission-card">
            <div>🥗</div>
            <h3>Quality First</h3>
            <p>
              We believe every great meal starts with quality
              ingredients and thoughtful preparation.
            </p>
          </div>

          <div className="mission-card">
            <div>⚡</div>
            <h3>Easy Experience</h3>
            <p>
              From exploring dishes to placing an order, we keep
              the experience simple and convenient.
            </p>
          </div>

          <div className="mission-card">
            <div>❤️</div>
            <h3>Customer Love</h3>
            <p>
              Your satisfaction inspires us to make every
              interaction better.
            </p>
          </div>
        </div>
      </section>

      <section className="about-cta">
        <h2>Ready to Taste Something Delicious?</h2>
        <p>Discover your next favourite meal with Servezy.</p>
        <button onClick={() => navigate("/menu")}>
          Order Now →
        </button>
      </section>
    </main>
  );
}

export default AboutPage;
