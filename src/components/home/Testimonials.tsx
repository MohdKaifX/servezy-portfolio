
import "./Testimonials.css";

type Review = {
  id: number;
  name: string;
  role: string;
  initials: string;
  rating: number;
  message: string;
};

const reviews: Review[] = [
  {
    id: 1,
    name: "Rahul Sharma",
    role: "Regular Customer",
    initials: "RS",
    rating: 5,
    message:
      "Amazing food and a very smooth ordering experience. The menu is easy to explore and the food quality is excellent!",
  },
  {
    id: 2,
    name: "Priya Verma",
    role: "Food Lover",
    initials: "PV",
    rating: 5,
    message:
      "I really love the variety of dishes available here. Everything feels simple, convenient and enjoyable.",
  },
  {
    id: 3,
    name: "Aman Khan",
    role: "Happy Customer",
    initials: "AK",
    rating: 5,
    message:
      "Great experience! The website is easy to use and finding my favourite food takes just a few clicks.",
  },
];

function Testimonials() {
  return (
    <section className="testimonials-section">
      <div className="testimonials-heading">
        <span className="testimonials-tag">CUSTOMER STORIES</span>

        <h2>
          Loved by Food Lovers,
          <span> Trusted by Many</span>
        </h2>

        <p>
          Don't just take our word for it. Here's what people say
          about their experience with Servezy.
        </p>
      </div>

      <div className="testimonials-container">
        {reviews.map((review) => (
          <div className="review-card" key={review.id}>
            <div className="review-card-top">
              <div className="review-stars">
                {"★".repeat(review.rating)}
              </div>

              <span className="review-quote">“</span>
            </div>

            <p className="review-message">
              "{review.message}"
            </p>

            <div className="review-divider"></div>

            <div className="review-customer">
              <div className="customer-avatar">
                {review.initials}
              </div>

              <div className="customer-info">
                <h3>{review.name}</h3>
                <span>{review.role}</span>
              </div>

              <div className="verified-customer" title="Customer review">
                ✓
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="testimonials-bottom">
        <span>❤️</span>
        Made with love, served with happiness.
      </div>
    </section>
  );
}

export default Testimonials;
