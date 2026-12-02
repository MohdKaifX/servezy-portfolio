
import { useNavigate, useParams } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useBackend } from "../context/BackendContext";
import StickyCartBar from "../components/common/StickyCartBar";
import "./FoodDetailsPage.css";

function FoodDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { cartItems, addToCart, increaseQuantity, decreaseQuantity } = useCart();

  const { dishes, menuState, refreshMenu } = useBackend();
  const food = dishes.find((dish) => dish.id === Number(id));

  const quantity = cartItems.find((item) => item.food.id === food?.id)?.quantity ?? 0;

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

          <h2>₹{food.price}</h2>

          {quantity > 0 ? (
            <div className="details-quantity" role="group" aria-label={`Quantity for ${food.name}`}>
              <button type="button" aria-label={`Decrease ${food.name} quantity`} onClick={() => decreaseQuantity(food.id)}>−</button>
              <output aria-label="Quantity">{quantity}</output>
              <button type="button" aria-label={`Increase ${food.name} quantity`} disabled={!food.isAvailable || quantity >= 99} onClick={() => increaseQuantity(food.id)}>+</button>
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
              onClick={() => addToCart(food)}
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
