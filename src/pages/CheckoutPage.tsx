
import "./CheckoutPage.css";
import { Link, useNavigate } from "react-router-dom";
import { useRef, useState } from "react";
import { useCounterOrder } from "../context/TableOrderContext";
import { cartLineKey, useCart } from "../context/CartContext";
import { useBackend } from "../context/BackendContext";
import { supabase } from "../services/supabase";

function pickupInputValue(time: number) {
  return new Date(time + 330 * 60_000).toISOString().slice(0, 16);
}

function CheckoutPage() {
  const navigate = useNavigate();
  const { counter } = useCounterOrder();

  const { cartItems, clearCart } = useCart();

  const { menuState, refreshMenu, session } = useBackend();
  const signedIn = Boolean(session && !session.user.is_anonymous);
  const [specialInstructions, setSpecialInstructions] = useState("");
  const [pickupName, setPickupName] = useState("");
  const [scheduled, setScheduled] = useState(false);
  const [pickupTime, setPickupTime] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [orderError, setOrderError] = useState("");
  const inFlight = useRef(false);
  const latestCartItems = cartItems;
  const [pickupWindow, setPickupWindow] = useState(() => {
    const now = Date.now();
    return { min: pickupInputValue(Math.ceil((now + 1) / 60_000) * 60_000), max: pickupInputValue(now + 86_400_000) };
  });
  const prepMinutes = Math.max(1, ...cartItems.map(item => item.food.prep_minutes ?? 10))
    + Math.min(10, Math.max(0, cartItems.reduce((count, item) => count + item.quantity, 0) - 1));

  const hasUnavailableItems = latestCartItems.some(
    (item) => !item.food.isAvailable
  );

  const cartTotal = latestCartItems.reduce(
    (total, item) => total + item.food.price * item.quantity,
    0
  );

  const handlePlaceOrder = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (session === undefined) return;
    if (!counter && !signedIn) {
      navigate("/login?next=checkout");
      return;
    }

    if (hasUnavailableItems) {
      setOrderError("Some items in your cart are out of stock. Remove them before placing your order.");
      return;
    }

    if (inFlight.current || menuState !== "ready") return;
    const pickupDate = !counter && scheduled ? new Date(pickupTime + ":00+05:30") : null;
    if (!counter && pickupName.trim().length < 2) {
      setOrderError("Enter the name for pickup.");
      return;
    }
    if (pickupDate && !(pickupDate.getTime() > Date.now() && pickupDate.getTime() <= Date.now() + 86_400_000)) {
      setOrderError("Choose a future pickup time within the next 24 hours (IST).");
      return;
    }

    inFlight.current = true;
    setSubmitting(true);
    setOrderError("");
    try {
      const cart = {
        p_instructions: specialInstructions,
        p_items: cartItems.map(({ food, quantity, addonIds }) => ({ dish_id: food.id, quantity, ...(addonIds?.length ? { addon_ids: addonIds } : {}) }))
          .sort((a, b) => a.dish_id - b.dish_id || String(a.addon_ids ?? "").localeCompare(String(b.addon_ids ?? ""))),
        p_expected_total: Math.round(cartTotal * 100) / 100,
      };
      const payload = {
        ...cart, p_counter: counter, p_name: pickupName.trim(), p_pickup_at: pickupDate?.toISOString() ?? null,
      };
      const storageKey = "servezy-pickup-request:" + (signedIn ? session?.user.id : "guest");
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(payload)));
      const fingerprint = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
      const previous = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
      const requestId: string = previous?.fingerprint === fingerprint ? previous.id : crypto.randomUUID();
      sessionStorage.setItem(storageKey, JSON.stringify({ id: requestId, fingerprint }));
      const { data: bill, error } = await supabase.rpc("servezy_place_pickup_with_bill", {
        ...payload, p_request_id: requestId,
      });
      if (error) throw error;
      if (!bill?.id) throw new Error("Could not load the order bill. Try again.");
      sessionStorage.removeItem(storageKey);
      clearCart();
      const { trackingToken, ...publicBill } = bill;
      navigate(trackingToken ? "/order-success#track=" + trackingToken : "/order-success", { replace: true, state: trackingToken ? null : { bill: publicBill } });
    } catch (error) {
      const message = error && typeof error === "object" && "message" in error ? String(error.message) : "Your order could not be placed.";
      setOrderError(message);
      void refreshMenu();
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  if (cartItems.length === 0) {
    return (
      <main className="checkout-page">
        <h2>Your Cart is Empty!</h2>
        <p>Please add some food before proceeding to checkout.</p>

        <button onClick={() => navigate("/menu")}>
          Back to Menu
        </button>
      </main>
    );
  }

  return (
    <main className="checkout-page">
      <header className="checkout-heading pickup-checkout-heading">
        <Link className="pickup-menu-button" to="/menu"><span aria-hidden="true">←</span> Back to Menu</Link>
        <h1>Checkout</h1>
        <p>{counter ? "Collect your order at the counter." : "Choose when to collect your order."}</p>
      </header>

      <div className="checkout-container">
        <section className="order-summary">
          <h2>Order Summary</h2>

          {latestCartItems.map((item) => (
            <div className="checkout-item" key={cartLineKey(item)}>
              <div>
                <h4>{item.food.name}</h4>
                <p>Quantity: {item.quantity}</p>

                {!item.food.isAvailable && (
                  <span className="checkout-out-of-stock">
                    Out of Stock
                  </span>
                )}
              </div>

              <h4>₹{item.food.price * item.quantity}</h4>
            </div>
          ))}

          <div className="checkout-price-breakdown">
            <div><span>Food subtotal</span><strong>₹{cartTotal}</strong></div>
            <div><span>Additional taxes / fees</span><strong>₹0</strong></div>
          </div>
          <div className="checkout-total">
            <h3>Total payable</h3>
            <h3>₹{cartTotal}</h3>
          </div>
          <div className="checkout-payment checkout-estimate">
            <strong>Estimated preparation: {prepMinutes}–{prepMinutes + 5} min</strong>
            <p>Based on the selected dishes and quantities. Kitchen queue and your chosen pickup time are included once staff accepts the order.</p>
            <p>Portfolio demo · No physical pickup address or operating hours are configured.</p>
          </div>
        </section>
        <section className="checkout-form">
          <h2>{counter ? "Counter pickup" : "Takeaway"}</h2>

          {hasUnavailableItems && (
            <p className="checkout-stock-warning">
              Some items are out of stock. Please remove them from your cart before placing the order.
            </p>
          )}

          {counter && <p className="pickup-checkout-note">Show the order reference on your bill when you collect.</p>}
          <form onSubmit={handlePlaceOrder}>
            {!counter && <>
              <label htmlFor="pickup-name">Name for pickup</label>
              <input id="pickup-name" autoComplete="name" required maxLength={100} value={pickupName} onChange={(event) => setPickupName(event.target.value)} />
              <label htmlFor="pickup-option">Pickup time (IST)</label>
              <select id="pickup-option" value={scheduled ? "scheduled" : "asap"} onChange={(event) => {
                setScheduled(event.target.value === "scheduled");
                setOrderError("");
                const now = Date.now();
                setPickupWindow({ min: pickupInputValue(Math.ceil((now + 1) / 60_000) * 60_000), max: pickupInputValue(now + 86_400_000) });
              }}>
                <option value="asap">As soon as ready</option>
                <option value="scheduled">Choose a pickup time</option>
              </select>
              {scheduled && <>
                <label htmlFor="pickup-time">Pickup date and time (IST)</label>
                <input id="pickup-time" type="datetime-local" required min={pickupWindow.min} max={pickupWindow.max} value={pickupTime} onChange={(event) => { setPickupTime(event.target.value); setOrderError(""); }} />
              </>}
            </>}
            <label htmlFor="checkout-instructions">Special Instructions <span className="checkout-optional">(optional)</span></label>
            <textarea
              id="checkout-instructions"
              maxLength={500}
              placeholder="For example, no onions"
              value={specialInstructions}
              onChange={(e) => setSpecialInstructions(e.target.value)}
            />

            <div className="checkout-payment">
              <span>Payment method</span>
              <strong>Pay at Counter</strong>
              <p>Cash or UPI at the counter. Staff records payment manually. This portfolio demo does not collect real payments.</p>
            </div>

            {orderError && <p className="checkout-notice checkout-notice-error" role="alert">{orderError}</p>}
            {menuState === "error" && <div className="checkout-notice checkout-notice-error" role="alert">
              Menu could not be loaded. <button className="checkout-retry" type="button" onClick={() => void refreshMenu()}>Retry</button>
            </div>}
            <button type="submit" disabled={hasUnavailableItems || submitting || menuState !== "ready" || session === undefined}>
              {hasUnavailableItems ? "Items Out of Stock" : submitting ? "Placing Order…" : counter ? "Place Counter Order" : signedIn ? "Place Takeaway Order" : "Sign In to Place Order"}
            </button>
          </form>
        </section>


      </div>
    </main>
  );
}

export default CheckoutPage;
