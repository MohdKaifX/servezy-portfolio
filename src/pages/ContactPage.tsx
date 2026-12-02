
import "./ContactPage.css";
import { useState } from "react";

function ContactPage() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: "",
    message: "",
  });

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    alert("Thank you for contacting Servezy! We will get back to you soon.");

    setFormData({
      name: "",
      email: "",
      subject: "",
      message: "",
    });
  };

  return (
    <main className="contact-page">
      <section className="contact-hero">
        <span>GET IN TOUCH</span>
        <h1>We'd Love to <span>Hear From You.</span></h1>
        <p>
          Have a question, suggestion, or feedback?
          Our team would be happy to hear from you.
        </p>
      </section>

      <section className="contact-container">
        <div className="contact-info">
          <span className="contact-label">CONTACT INFORMATION</span>
          <h2>Let's Start a Conversation</h2>
          <p>
            Reach out to us for any questions or assistance.
            We're always happy to help.
          </p>

          <div className="contact-info-item">
            <div>✉️</div>
            <section>
              <h3>Email Us</h3>
              <p>support@servezy.com</p>
            </section>
          </div>

          <div className="contact-info-item">
            <div>📞</div>
            <section>
              <h3>Call Us</h3>
              <p>+91 98765 43210</p>
            </section>
          </div>

          <div className="contact-info-item">
            <div>📍</div>
            <section>
              <h3>Our Location</h3>
              <p>India</p>
            </section>
          </div>

          <div className="contact-note">
            <span>❤️</span>
            <p>Your feedback helps us make Servezy better.</p>
          </div>
        </div>

        <div className="contact-form-card">
          <h2>Send Us a Message</h2>
          <p>Fill out the form and we'll get back to you.</p>

          <form onSubmit={handleSubmit}>
            <label htmlFor="name">Full Name</label>
            <input
              id="name"
              name="name"
              type="text"
              placeholder="Enter your full name"
              value={formData.name}
              onChange={handleChange}
              minLength={3}
              required
            />

            <label htmlFor="email">Email Address</label>
            <input
              id="email"
              name="email"
              type="email"
              placeholder="Enter your email"
              value={formData.email}
              onChange={handleChange}
              required
            />

            <label htmlFor="subject">Subject</label>
            <input
              id="subject"
              name="subject"
              type="text"
              placeholder="What is this regarding?"
              value={formData.subject}
              onChange={handleChange}
              required
            />

            <label htmlFor="message">Your Message</label>
            <textarea
              id="message"
              name="message"
              placeholder="Write your message here..."
              rows={5}
              value={formData.message}
              onChange={handleChange}
              minLength={10}
              required
            />

            <button type="submit">Send Message <span>→</span></button>
          </form>
        </div>
      </section>
    </main>
  );
}

export default ContactPage;
