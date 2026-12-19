
import { useNavigate, useParams } from "react-router-dom";
import { useState } from "react";
import { cartLineKey, foodWithAddons, useCart } from "../context/CartContext";
import { useBackend } from "../context/BackendContext";
import StickyCartBar from "../components/common/StickyCartBar";
import "./FoodDetailsPage.css";

function FoodDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { cartItems, addToCart, increaseQuantity, decreaseQuantity } = useCart();

  const { dishes, menuState, refreshMenu } = useBackend();
  const food = dishes.find((dish) => dish.id === Number(id));
  const [customization, setCustomization] = useState<{ id?: string; addons: string[] }>({ addons: [] });
  const addonIds = customization.id === id ? customization.addons : [];
  const selectedFood = food ? foodWithAddons(food, addonIds) : undefined;
  const key = selectedFood ? cartLineKey({ food: selectedFood, quantity: 1, addonIds }) : undefined;
  const quantity = cartItems.find((item) => cartLineKey(item) === key)?.quantity ?? 0;

  if (menuState !== "ready") {
    return <section className="food-details-page">
      {menuState === "loading" ? <p role="status">Loading dish…</p> :
        <p role="alert">Menu could not be loaded. <button onClick={() => void refreshMenu()}>Retry</button></p>}
    </section>;
  }
  if (!food) {
    return (
      <section className="food-details-page">
        <h2>Food not found!</h2>
        <button className="back-btn" onClick={() => navigate("/menu")}>
          Back to Menu
        </button>
      </section>
    );
  }

  return (
    <section className={`food-details-page${cartItems.length ? " has-cart-bar" : ""}`}>
      <button
        className="back-btn"
        onClick={() => navigate("/menu")}
      >
        ← Back to Menu
      </button>

      <div className="food-details-container">
        <div className="food-details-image">
          <img src={food.image} alt={food.name} />
        </div>

        <div className="food-details-content">
          <span className="food-category">{food.category}</span>

          <h1>{food.name}</h1>

          <div className="details-rating">
            ★ {food.rating} / 5
          </div>

          <p>{food.description}</p>
          <section className="details-addons dish-information" aria-label="Dietary and allergen information">
            <h3>Food information</h3>
            <p><strong>Dietary:</strong> {food.dietary_label && food.dietary_label !== "unverified"
              ? food.dietary_label : /chicken|pepperoni/i.test(food.name) ? "Non-vegetarian (menu description)" : /veg|paneer|margherita|farmhouse/i.test(food.name) ? "Vegetable or cheese-based recipe (dietary status unverified)" : "Not verified"}</p>
            <p><strong>Ingredients:</strong> {food.ingredients || food.description}
              {!food.ingredients && /burger/i.test(food.name) && !/vegetable patty/i.test(food.description) && " Patty type not specified."}</p>
            <p><strong>Allergen information:</strong> {food.allergen_notes || (/cheese|milk|paneer/i.test(food.description) ? "Menu description indicates milk ingredients. Other allergens are not verified." : "Not verified.")}</p>
            <p>Confirm ingredients, add-ons and cross-contact with staff before ordering if you have an allergy.</p>
          </section>

          {food.isAvailable && Boolean(food.addons?.length) && <fieldset className="details-addons">
            <legend>Customize your dish</legend>
            {food.addons?.map((addon) => <label key={addon.id}>
              <input type="checkbox" checked={addonIds.includes(addon.id)} onChange={(event) => {
                const addons = event.target.checked ? [...addonIds, addon.id] : addonIds.filter((value) => value !== addon.id);
                setCustomization({ id, addons: addons.sort() });
              }} />
              <span>{addon.label}</span><strong>{addon.price ? `+₹${addon.price}` : "Included"}</strong>
            </label>)}
          </fieldset>}
          <h2>₹{selectedFood?.price ?? food.price}</h2>

          {quantity > 0 ? (
            <div className="details-quantity" role="group" aria-label={`Quantity for ${food.name}`}>
              <button type="button" aria-label={`Decrease ${food.name} quantity`} onClick={() => decreaseQuantity(key ?? food.id)}>−</button>
              <output aria-label="Quantity">{quantity}</output>
              <button type="button" aria-label={`Increase ${food.name} quantity`} disabled={!food.isAvailable || quantity >= 99} onClick={() => increaseQuantity(key ?? food.id)}>+</button>
            </div>
          ) : !food.isAvailable ? (
            <button
              className="details-add-btn out-of-stock-btn"
              disabled
            >
              Out of Stock
            </button>
          ) : (
            <button
              className="details-add-btn"
              type="button"
              onClick={() => addToCart(food, addonIds)}
            >
              Add to Cart +
            </button>
          )}
        </div>
      </div>
      <StickyCartBar />
    </section>
  );
}

export default FoodDetailsPage;
