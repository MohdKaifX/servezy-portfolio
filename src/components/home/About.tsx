
import "./About.css";

function About() {
  return (
    <section className="about-section">
      <div className="about-container">
        <div className="about-visual">
          <div className="about-main-image">
            <img
              src="https://images.unsplash.com/photo-1547592180-85f173990554?w=900&auto=format&fit=crop&q=85"
              alt="Freshly prepared delicious food"
            />

            <div className="about-image-overlay">
              <span>Made With Love</span>
              <h3>Freshness in Every Bite</h3>
            </div>
          </div>

          <div className="about-experience">
            <span className="about-experience-icon">✦</span>
            <h2>100%</h2>
            <p>Fresh & Quality Food</p>
          </div>

          <div className="about-floating-text">
            <span>❤️</span>
            Prepared with passion
          </div>
        </div>

        <div className="about-content">
          <span className="about-tag">ABOUT SERVEZY</span>

          <h2>
            Good Food Brings
            <span> Happiness</span>
          </h2>

          <p className="about-description">
            Welcome to Servezy! We believe that great food creates
            unforgettable experiences. Our goal is to make ordering
            delicious food simple, convenient and enjoyable.
          </p>

          <p className="about-description">
            From fresh ingredients to carefully prepared dishes,
            we focus on quality, taste and a delightful food experience
            with every order.
          </p>

          <div className="about-features">
            <div>
              <span>✓</span>
              Fresh Ingredients
            </div>

            <div>
              <span>✓</span>
              Quality Food
            </div>

            <div>
              <span>✓</span>
              Easy Ordering
            </div>

            <div>
              <span>✓</span>
              Customer Satisfaction
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default About;
