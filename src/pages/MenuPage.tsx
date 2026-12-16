
import "./MenuPage.css";
import { useCounterOrder } from "../context/TableOrderContext";
import PopularDishes from "../components/home/PopularDishes";
import MenuAssistant from "../components/home/MenuAssistant";

function MenuPage() {
  const { counter } = useCounterOrder();
  if (counter) {
    return <main className="menu-page table-menu-page">
      <header className="table-menu-heading"><h1>Menu</h1></header>
      <MenuAssistant />
      <PopularDishes showFilters compact />
    </main>;
  }

  return (
    <main className="menu-page">
      <section className="menu-hero">
        <span>EXPLORE OUR MENU</span>
        <h1>Discover Delicious Food</h1>
        <p>
          Explore our collection of delicious dishes
          prepared to make your day better.
        </p>
      </section>

      <MenuAssistant />
      <PopularDishes showFilters={true} />
    </main>
  );
}

export default MenuPage;
