
import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import { useBackend } from "../context/BackendContext";
import { cartLineKey, foodWithAddons, useCart } from "../context/CartContext";
import "./CartPage.css";

function CartPage() {
  const {
    cartItems,
    totalItems,
    increaseQuantity,
    decreaseQuantity,
    removeItem,
    customizeItem,
  } = useCart();

  const navigate = useNavigate();
  const { dishes } = useBackend();
  const [editing, setEditing] = useState<{ key: string | number; ids: string[] }>();
  const [editError, setEditError] = useState("");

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
                  {item.food.isAvailable && dishes.some(dish => dish.id === item.food.id && dish.addons?.length) &&
                    <button type="button" className="pickup-menu-button cart-edit" onClick={() => {
                      setEditing({ key: cartLineKey(item), ids: item.addonIds ?? [] }); setEditError("");
                    }}>Edit customization</button>}
                  {editing?.key === cartLineKey(item) && (() => {
                    const dish = dishes.find(d => d.id === item.food.id);
                    if (!dish) return null;
                    return <fieldset className="details-addons cart-customize">
                      <legend>Customize your dish</legend>
                      {dish.addons?.map(addon => <label key={addon.id}>
                        <input type="checkbox" checked={editing.ids.includes(addon.id)} onChange={event => {
                          setEditing({ key: editing.key, ids: event.target.checked ? [...editing.ids, addon.id] : editing.ids.filter(id => id !== addon.id) });
                          setEditError("");
                        }} />
                        <span>{addon.label}</span><strong>{addon.price ? `+₹${addon.price}` : "Included"}</strong>
                      </label>)}
                      <p>Updated price: ₹{foodWithAddons(dish, editing.ids).price} each</p>
                      {editError && <p role="alert">{editError}</p>}
                      <div className="cart-edit-actions">
                        <button type="button" className="pickup-menu-button" onClick={() => {
                          if (customizeItem(editing.key, editing.ids)) setEditing(undefined);
                          else setEditError("This customization is unavailable or exceeds the quantity limit.");
                        }}>Save changes</button>
                        <button type="button" className="pickup-menu-button" onClick={() => setEditing(undefined)}>Cancel</button>
                      </div>
                    </fieldset>;
                  })()}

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
              <span>Food subtotal</span>
              <strong>₹{totalPrice}</strong>
            </div>
            <div><span>Additional taxes / fees</span><strong>₹0</strong></div>
            <div>
              <span>Total payable at counter</span>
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
