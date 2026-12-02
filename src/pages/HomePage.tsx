
import Hero from "../components/home/Hero";
import Categories from "../components/home/Categories";
import PopularDishes from "../components/home/PopularDishes";
import About from "../components/home/About";
import WhyChooseUs from "../components/home/WhyChooseUs";
import Testimonials from "../components/home/Testimonials";

function HomePage() {
  return (
    <>
      <Hero />
      <Categories />
      <PopularDishes />
      <About />
      <WhyChooseUs />
      <Testimonials />
    </>
  );
}

export default HomePage;
