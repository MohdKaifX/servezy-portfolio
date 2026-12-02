
import { useNavigate } from "react-router-dom";
import "./Categories.css";
import { useBackend } from "../../context/BackendContext";

const featuredCategories = [
  {
    id: 1,
    name: "Pizza",
    items: "Freshly baked",
    image:
      "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=600&auto=format&fit=crop&q=85",
  },
  {
    id: 2,
    name: "Burger",
    items: "Juicy & delicious",
    image:
      "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&auto=format&fit=crop&q=85",
  },
  {
    id: 3,
    name: "Pasta",
    items: "Creamy flavours",
    image:
      "https://images.unsplash.com/photo-1473093295043-cdd812d0e601?w=600&auto=format&fit=crop&q=85",
  },
  {
    id: 4,
    name: "Chinese",
    items: "Oriental delights",
    image:
      "https://images.unsplash.com/photo-1585032226651-759b368d7246?w=600&auto=format&fit=crop&q=85",
  },
  {
    id: 5,
    name: "Desserts",
    items: "Sweet cravings",
    image:
      "https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=600&auto=format&fit=crop&q=85",
  },
  {
    id: 6,
    name: "Drinks",
    items: "Cool & refreshing",
    image:
      "https://images.unsplash.com/photo-1544145945-f90425340c7e?w=600&auto=format&fit=crop&q=85",
  },
];

function Categories() {
  const navigate = useNavigate();
  const { dishes } = useBackend();
  const coverDishes = new Map<string, (typeof dishes)[number]>();
  for (const dish of dishes) {
    if (dish.category.trim().toLowerCase() === "biryani") continue;
    if (!coverDishes.has(dish.category)) coverDishes.set(dish.category, dish);
  }
  const categories = [
    ...featuredCategories.filter((category) => coverDishes.has(category.name)),
    ...Array.from(coverDishes, ([name, dish]) => ({ id: name, name, items: "", image: dish.image }))
      .filter((category) => !featuredCategories.some((featured) => featured.name === category.name)),
  ];

  const handleCategoryClick = (categoryName: string) => {
    navigate("/menu", {
      state: { selectedCategory: categoryName },
    });
  };

  return (
    <section className="categories-section">
      <div className="categories-heading">
        <span className="categories-tag">EXPLORE OUR MENU</span>

        <h2>
          Explore Our <span>Food Categories</span>
        </h2>

        <p>
          From delicious burgers to sweet desserts, discover
          something special for every craving.
        </p>
      </div>

      <div className="categories-container">
        {categories.map((category) => (
          <button
            className="category-card"
            key={category.id}
            onClick={() => handleCategoryClick(category.name)}
            aria-label={`Explore ${category.name}`}
          >
            <div className="category-image-wrapper">
              <img
                src={category.image}
                alt={category.name}
                className="category-image"
                loading="lazy"
              />

              <div className="category-image-overlay"></div>

              <span className="category-arrow">↗</span>

              <div className="category-content">
                <h3>{category.name}</h3>
                {category.items && <p>{category.items}</p>}
              </div>
            </div>
          </button>
        ))}
      </div>

      <div className="categories-bottom">
        <span>Can't decide what to eat?</span>

        <button onClick={() => navigate("/menu")}>
          View Full Menu <span>→</span>
        </button>
      </div>
    </section>
  );
}

export default Categories;
