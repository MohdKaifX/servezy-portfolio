import { useNavigate } from "react-router-dom";
import { useCart } from "../../context/CartContext";
import "./StickyCartBar.css";

export default function StickyCartBar() {
  const navigate = useNavigate();
  const { cartItems, totalItems } = useCart();
  if (!totalItems) return null;

  const cartTotal = cartItems.reduce((total, item) => total + item.food.price * item.quantity, 0);
  return (
    <div className="sticky-cart-bar">
      <div className="sticky-cart-info">
        <div className="sticky-cart-count">
          <span>{totalItems}</span>
          {totalItems === 1 ? " Item" : " Items"} in your cart
        </div>

        <div className="sticky-cart-total">
          Total: ₹{cartTotal}
        </div>
      </div>

      <button
        type="button"
        className="sticky-cart-btn"
        onClick={() => navigate("/cart")}
      >
        View Cart <span>→</span>
      </button>
    </div>
  );
}
