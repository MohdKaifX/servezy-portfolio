
import { Link, useNavigate } from "react-router-dom";
import { cartLineKey, useCart } from "../context/CartContext";
import "./CartPage.css";

function CartPage() {
  const {
    cartItems,
    totalItems,
    increaseQuantity,
    decreaseQuantity,
    removeItem,
  } = useCart();

  const navigate = useNavigate();

  const hasUnavailableItems = cartItems.some(
    (item) => !item.food.isAvailable
  );

  const totalPrice = cartItems.reduce(
    (total, item) => total + item.food.price * item.quantity,
    0
  );

  const handleCheckout = () => {
    if (hasUnavailableItems) return;

    navigate("/checkout", {
      state: {
        cartItems,
        cartTotal: totalPrice,
      },
    });
  };

  return (
    <section className="cart-page">
      <h1>My Cart</h1>
      {cartItems.length > 0 && <Link className="pickup-menu-button cart-menu-link" to="/menu"><span aria-hidden="true">←</span> Back to Menu</Link>}

      {cartItems.length === 0 ? (
        <div className="empty-cart">
          <h2>Your cart is empty!</h2>
          <p>Add some delicious food to get started.</p>
          <button onClick={() => navigate("/menu")}>
            Back to Menu
          </button>
        </div>
      ) : (
        <>
          <div className="cart-page-items">
            {cartItems.map((item) => (
              <div className="cart-page-item" key={cartLineKey(item)}>
                <img
                  src={item.food.image}
                  alt={item.food.name}
                />

                <div className="cart-page-info">
                  <h3>{item.food.name}</h3>
                  <p>₹{item.food.price}</p>

                  {!item.food.isAvailable && (
                    <span className="cart-out-of-stock">
                      Out of Stock
                    </span>
                  )}

                  <div className="cart-page-quantity">
                    <button
                      disabled={!item.food.isAvailable}
                      onClick={() => decreaseQuantity(cartLineKey(item))}
                    >
                      −
                    </button>

                    <span>{item.quantity}</span>

                    <button
                      disabled={!item.food.isAvailable}
                      onClick={() => increaseQuantity(cartLineKey(item))}
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="cart-page-actions">
                  <strong>
                    ₹{item.food.price * item.quantity}
                  </strong>

                  <button
                    className="cart-remove-btn"
                    onClick={() => removeItem(cartLineKey(item))}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="cart-page-summary">
            <h2>Order Summary</h2>

            <div>
              <span>Total Items</span>
              <strong>{totalItems}</strong>
            </div>

            <div>
              <span>Total Amount</span>
              <strong>₹{totalPrice}</strong>
            </div>

            {hasUnavailableItems && (
              <p className="cart-availability-warning">
                Please remove out-of-stock items before checkout.
              </p>
            )}

            <button
              onClick={handleCheckout}
              disabled={hasUnavailableItems}
            >
              Proceed to Checkout
            </button>
          </div>
        </>
      )}
    </section>
  );
}

export default CartPage;
