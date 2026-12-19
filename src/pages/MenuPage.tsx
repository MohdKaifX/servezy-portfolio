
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
    <main className="menu-page table-menu-page">
      <header className="table-menu-heading"><h1>Menu</h1></header>

      <MenuAssistant />
      <PopularDishes showFilters compact />
    </main>
  );
}

export default MenuPage;
