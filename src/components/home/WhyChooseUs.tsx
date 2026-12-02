
import "./WhyChooseUs.css";

const features = [
  {
    id: 1,
    icon: "🥗",
    number: "01",
    title: "Fresh Ingredients",
    description:
      "We carefully select fresh and quality ingredients to bring deliciousness to every bite.",
  },
  {
    id: 2,
    icon: "⚡",
    number: "02",
    title: "Easy Ordering",
    description:
      "Discover your favorite meals and place your food order in just a few simple clicks.",
  },
  {
    id: 3,
    icon: "📱",
    number: "03",
    title: "Counter QR Ordering",
    description:
      "Scan the QR at the counter to browse the menu and order.",
  },
  {
    id: 4,
    icon: "❤️",
    number: "04",
    title: "Customer First",
    description:
      "Your satisfaction matters to us. We always aim to make every food experience special.",
  },
];

function WhyChooseUs() {
  return (
    <section className="why-section">
      <div className="why-heading">
        <span className="why-tag">WHY CHOOSE SERVEZY</span>

        <h2>
          More Than Food,
          <span> It's an Experience</span>
        </h2>

        <p>
          From fresh ingredients to a seamless ordering experience,
          we make every moment with food special.
        </p>
      </div>

      <div className="why-container">
        {features.map((feature) => (
          <div className="why-card" key={feature.id}>
            <div className="why-card-top">
              <div className="why-icon">{feature.icon}</div>
              <span className="why-number">{feature.number}</span>
            </div>

            <h3>{feature.title}</h3>

            <p>{feature.description}</p>

            <div className="why-card-line"></div>
          </div>
        ))}
      </div>
    </section>
  );
}

export default WhyChooseUs;
