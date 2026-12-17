
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useCart } from "../../context/CartContext";
import { useBackend } from "../../context/BackendContext";
import type { Food } from "../../context/CartContext";
import StickyCartBar from "../common/StickyCartBar";
import "./PopularDishes.css";
import FoodFilters from "./FoodFilters";

type FoodCardProps = {
  food: Food;
  index: number;
  saved: boolean;
  onSave: () => void;
  compact: boolean;
  quantity: number;
  onAddToCart: (food: Food) => void;
  onIncrease: (foodId: number) => void;
  onDecrease: (foodId: number) => void;
  onViewDetails: (foodId: number) => void;
};

type PopularDishesProps = {
  showFilters?: boolean;
  compact?: boolean;
};

type SortOption = "recommended" | "price-low" | "price-high" | "rating";

function dishSources(image: string) {
  if (!image?.startsWith("https://images.unsplash.com/photo-")) return undefined;
  const url = new URL(image);
  url.searchParams.set("auto", "format");
  url.searchParams.set("q", "78");
  return [240, 400, 600, 800].map(width => {
    url.searchParams.set("w", String(width));
    return url.href + " " + width + "w";
  }).join(", ");
}

function FoodCard({
  food,
  index,
  saved,
  onSave,
  compact,
  quantity,
  onAddToCart,
  onIncrease,
  onDecrease,
  onViewDetails,
}: FoodCardProps) {
  const [justAdded, setJustAdded] = useState(false);

  const hasAddons = Boolean(food.addons?.length);

  const handleAdd = () => {
    if (hasAddons) {
      onViewDetails(food.id);
      return;
    }

    onAddToCart(food);
    setJustAdded(true);

    window.setTimeout(() => {
      setJustAdded(false);
    }, 900);
  };

  return (
    <div
      className="food-card"
      onClick={() => onViewDetails(food.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onViewDetails(food.id);
        }
      }}
    >
      <div className="food-image">
        <img src={food.image} alt={food.name} decoding="async"
          srcSet={dishSources(food.image)}
          sizes={compact ? "(max-width: 600px) 35vw, (max-width: 960px) 44vw, 30vw" : "(max-width: 600px) 90vw, (max-width: 960px) 44vw, 30vw"}
          loading={compact && index === 0 ? "eager" : "lazy"} />

        {!compact && <span className="food-badge">
          {index === 0 ? "BESTSELLER" : "POPULAR"}
        </span>}

        {!food.isAvailable && (
          <span className="availability-badge unavailable">
            Out of Stock
          </span>
        )}

        <span className="food-rating">
          <span>★</span> {food.rating}
        </span>
      </div>

      <div className="food-details">
        <button type="button" className="save-dish" aria-label={"Favourite " + food.name} aria-pressed={saved}
            onClick={event => { event.stopPropagation(); onSave(); }}>{saved ? "♥" : "♡"}</button>
        <div className="food-category">{food.category}</div>
        <h3>{food.name}</h3>
        <p>{food.description}</p>

        <div className="food-bottom">
          <div className="food-price">
            {!compact && <span>Starting from</span>}
            <h4>₹{food.price}</h4>
          </div>

          {!food.isAvailable ? (
            <button
              type="button"
              className="add-food-btn out-of-stock-btn"
              disabled
            >
              Out of Stock
            </button>
          ) : quantity === 0 || hasAddons ? (
            <button
              type="button"
              className={`add-food-btn ${justAdded ? "added" : ""}`}
              onClick={(e) => {
                e.stopPropagation();
                handleAdd();
              }}
            >
              {justAdded ? "✓ Added!" : "+ Add"}
            </button>
          ) : (
            <div
              className="quantity-selector"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                aria-label={`Decrease ${food.name} quantity`}
                onClick={() => onDecrease(food.id)}
              >
                −
              </button>

              <span key={quantity} className="quantity-value">
                {quantity}
              </span>

              <button
                type="button"
                aria-label={`Increase ${food.name} quantity`}
                onClick={() => onIncrease(food.id)}
              >
                +
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PopularDishes({ showFilters = false, compact = false }: PopularDishesProps) {
  const { dishes, menuState, refreshMenu } = useBackend();
  const {
    cartItems,
    addToCart,
    increaseQuantity,
    decreaseQuantity,
  } = useCart();

  const navigate = useNavigate();
  const location = useLocation();

  const [params, setParams] = useSearchParams();
  const onlySaved = showFilters && params.get("favourites") === "1";
  const [saveNotice, setSaveNotice] = useState<{ saved: boolean } | null>(null);

  useEffect(() => {
    if (!saveNotice) return;
    const timer = window.setTimeout(() => setSaveNotice(null), 3000);
    return () => window.clearTimeout(timer);
  }, [saveNotice]);
  function setOnlySaved(enabled: boolean) {
    const next = new URLSearchParams(params);
    if (enabled) next.set("favourites", "1");
    else next.delete("favourites");
    setParams(next);
  }
  const [localOnly, setLocalOnly] = useState(false);
  const [saved, setSaved] = useState<number[]>(() => {
    try {
      const list = JSON.parse(localStorage.getItem("servezy-favourites") ?? "[]");
      return Array.isArray(list) ? list.filter(Number.isSafeInteger) : [];
    } catch { return []; }
  });
  function toggleSaved(id: number) {
    const removing = saved.includes(id);
    const next = removing ? saved.filter(value => value !== id) : [...saved, id];
    setSaveNotice({ saved: !removing });
    setSaved(next);
    try { localStorage.setItem("servezy-favourites", JSON.stringify(next)); }
    catch { setLocalOnly(true); }
  }
  const [categorySelection, setSelectedCategory] = useState<{ locationKey: string; name: string }>();
  const categories = Array.from(new Set(dishes.map((dish) => dish.category)));
  const preferredOrder = ["Pizza", "Burger", "Pasta", "Chinese", "Biryani", "Desserts", "Drinks"];
  categories.sort((a, b) => {
    const rank = (name: string) => preferredOrder.includes(name) ? preferredOrder.indexOf(name) : preferredOrder.length;
    return rank(a) - rank(b) || a.localeCompare(b);
  });
  const requestedCategory = categorySelection?.locationKey === location.key ? categorySelection.name : location.state?.selectedCategory;
  const selectedCategory = categories.includes(requestedCategory) ? requestedCategory : "All";
  const selectCategory = (name: string) => setSelectedCategory({ locationKey: location.key, name });
  const [searchTerm, setSearchTerm] = useState("");
  const [sortOption, setSortOption] =
    useState<SortOption>("recommended");

  const filteredDishes = dishes.filter((food) => {
    const matchesCategory =
      selectedCategory === "All" ||
      food.category === selectedCategory;

    const matchesSearch = (
      food.name + " " + food.description + " " + food.category
    )
      .toLowerCase()
      .includes(searchTerm.toLowerCase().trim());

    return onlySaved ? saved.includes(food.id) : matchesCategory && matchesSearch;
  });

  const sortedDishes = [...filteredDishes].sort((a, b) => {
    switch (sortOption) {
      case "price-low":
        return a.price - b.price;
      case "price-high":
        return b.price - a.price;
      case "rating":
        return Number(b.rating) - Number(a.rating);
      default:
        return dishes.indexOf(a) - dishes.indexOf(b);
    }
  });

  const displayedDishes = showFilters
    ? sortedDishes
    : sortedDishes.slice(0, 6);

  const clearSearch = () => {
    setOnlySaved(false);
    setSearchTerm("");
    selectCategory("All");
  };

  return (
    <section className="popular-section">
      {saveNotice && <div className={cartItems.length ? "favourites-notice favourites-notice--above-cart" : "favourites-notice"}>
        <span className="favourites-notice-icon" aria-hidden="true">{saveNotice.saved ? "♥" : "♡"}</span>
        <span role="status">{saveNotice.saved ? "Saved to Favourites" : "Removed from Favourites"}</span>
        {saveNotice.saved && !onlySaved && <Link to="/menu?favourites=1" onClick={() => setSaveNotice(null)}>View</Link>}
        <button type="button" aria-label="Dismiss favourites message" onClick={() => setSaveNotice(null)}>×</button>
      </div>}
      {!compact && <div className="popular-heading">
        <span className="popular-tag">
          {showFilters ? "EXPLORE OUR COLLECTION" : "OUR SPECIALS"}
        </span>

        <h2>
          {showFilters ? "Explore Our Menu" : "Our Most Loved Dishes"}
        </h2>

        <p>
          {showFilters
            ? "Discover delicious meals prepared fresh for you."
            : "Handpicked favourites made with fresh ingredients and lots of love."}
        </p>
      </div>}

      {showFilters && (
        <>
          {!onlySaved && <div className="food-search">
            <span>🔍</span>

            <input
              type="text"
              aria-label="Search dishes"
              placeholder={compact ? "Search dishes" : "Search for your favourite food..."}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />

            {searchTerm && (
              <button
                type="button"
                className="clear-search-btn"
                onClick={() => setSearchTerm("")}
                aria-label="Clear search"
              >
                ✕
              </button>
            )}
          </div>}

          <button type="button" className="saved-filter" aria-pressed={onlySaved}
            onClick={() => {
              if (!onlySaved) {
                selectCategory("All");
                setSearchTerm("");
              }
              setOnlySaved(!onlySaved);
            }}>♥ Favourites ({dishes.filter(d => saved.includes(d.id)).length})</button>
          {onlySaved && !saved.length && <p role="status">Tap a heart to save a dish on this device.</p>}
          {localOnly && <p role="status">Storage unavailable. Favourites will reset when you leave this page.</p>}
          {!onlySaved && <FoodFilters
            categories={categories}
            selectedCategory={selectedCategory}
            onCategoryChange={selectCategory}
          />}

          <div className={compact ? "table-menu-options" : undefined}>
          <div className="food-sort">
            <label htmlFor="food-sort-select">Sort by:</label>

            <select
              id="food-sort-select"
              value={sortOption}
              onChange={(e) =>
                setSortOption(e.target.value as SortOption)
              }
            >
              <option value="recommended">Recommended</option>
              <option value="price-low">Price: Low to High</option>
              <option value="price-high">Price: High to Low</option>
              <option value="rating">Rating: Highest First</option>
            </select>
          </div>

          <button
            type="button"
            className="reset-filters-btn"
            onClick={() => {
              selectCategory("All");
              setSearchTerm("");
              setOnlySaved(false);
              setSortOption("recommended");
            }}
          >
            ↺ Reset Filters
          </button>
          </div>

          <div className="food-results-count" hidden={menuState !== "ready"}>
            Showing <strong>{displayedDishes.length}</strong>{" "}
            {displayedDishes.length === 1 ? "dish" : "dishes"}

            {selectedCategory !== "All" && (
              <> in <strong>{selectedCategory}</strong></>
            )}
          </div>
        </>
      )}

      {menuState === "loading" && <p className="food-menu-notice" role="status">Loading menu…</p>}
      {menuState === "error" && <p className="food-menu-notice" role="alert">Menu could not be loaded. <button onClick={() => void refreshMenu()}>Retry</button></p>}
      <div className="food-container" hidden={menuState !== "ready"}>
        {displayedDishes.length > 0 ? (
          displayedDishes.map((food, index) => {
            const cartItem = cartItems.find(
              (item) => item.food.id === food.id && !item.addonIds?.length
            );

            return (
              <FoodCard
                key={food.id}
                food={food}
                index={index}
                saved={saved.includes(food.id)}
                onSave={() => toggleSaved(food.id)}
                compact={compact}
                quantity={cartItem?.quantity ?? 0}
                onAddToCart={addToCart}
                onIncrease={increaseQuantity}
                onDecrease={decreaseQuantity}
                onViewDetails={(foodId) => navigate(`/food/${foodId}`)}
              />
            );
          })
        ) : (
          <div className="empty-menu">
            <div className="empty-menu-icon">🍽️</div>
            <h3>No dishes found!</h3>

            <p>
              We couldn't find any dishes matching your search.
              Try another food name or explore all categories.
            </p>

            <button type="button" onClick={clearSearch}>
              Explore All Dishes
            </button>
          </div>
        )}
      </div>

      <StickyCartBar />

      {!showFilters && (
        <div className="popular-view-all">
          <button onClick={() => navigate("/menu")}>
            Explore Full Menu <span>→</span>
          </button>
        </div>
      )}
    </section>
  );
}

export default PopularDishes;
