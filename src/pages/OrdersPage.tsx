import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useBackend } from "../context/BackendContext";
import { cartLineKey, foodWithAddons, useCart } from "../context/CartContext";
import type { CartItem } from "../context/CartContext";
import { supabase } from "../services/supabase";
import "./OrderSuccessPage.css";

const trackingStages = [
  { status: "placed", label: "Placed" },
  { status: "preparing", label: "Preparing" },
  { status: "out_for_delivery", label: "Out for delivery" },
  { status: "delivered", label: "Delivered" },
];

function stagesFor(order: Order) {
  return order.is_takeaway ? trackingStages.map((stage) => ({ ...stage,
    label: stage.status === "out_for_delivery" ? "Ready for Pickup" : stage.status === "delivered" ? "Collected" :
      stage.status === "placed" && order.acceptance === "accepted" ? "Order Accepted" : stage.label,
  })) : trackingStages;
}

function OrderTracking({ order }: { order: Order }) {
  const { status, acceptance } = order;
  const stages = stagesFor(order);
  if (acceptance === "pending" || acceptance === "rejected") {
    return <p role="status">{acceptance === "pending" ? "Awaiting Acceptance" : "Order Rejected"}</p>;
  }
  const current = stages.findIndex((stage) => stage.status === status);
  if (current === -1) {
    return <p role="status">{status === "cancelled" ? "Order cancelled" : "Tracking update unavailable"}</p>;
  }
  return <>
    <p role="status">Status · {stages[current].label}</p>
    <ol className="order-tracking" aria-label={order.is_takeaway ? "Pickup progress" : "Delivery progress"}>
      {stages.map((stage, index) => {
        const completed = index < current || (index === current && status === "delivered");
        return <li
        key={stage.status}
        className={completed ? "completed" : undefined}
        aria-current={index === current ? "step" : undefined}
      >
        <span aria-hidden="true">{completed ? "✓" : ""}</span>
        {stage.label}
      </li>;
      })}
    </ol>
  </>;
}

type OrderFilter = "all" | "active" | "delivered" | "cancelled";

type Order = {
  id: string;
  status: string;
  total: number;
  created_at: string;
  is_takeaway: boolean;
  is_counter: boolean;
  acceptance: "pending" | "accepted" | "rejected" | null;
  order_items: Array<{ dish_id: number; dish_name: string; quantity: number; unit_price: number; addon_ids?: string[] }>;
};

function downloadOrderSummary(order: Order) {
  const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
  const status = order.acceptance === "pending" ? "Awaiting Acceptance" : order.acceptance === "rejected" ? "Rejected" : stagesFor(order).find((stage) => stage.status === order.status)?.label ??
    (order.status === "cancelled" ? "Cancelled" : "Unavailable");
  const date = new Intl.DateTimeFormat("en-IN", {
    dateStyle: "long", timeStyle: "short", timeZone: "Asia/Kolkata",
  }).format(new Date(order.created_at));
  const lines = [
    "Servezy order summary",
    "Order ID: " + order.id,
    "Order date: " + date + " IST",
    "Status: " + status,
    "",
    ...order.order_items.map(({ quantity, dish_name, unit_price }) =>
      quantity + " × " + dish_name.replace(/[\r\n]+/g, " ") + " · " + currency.format(unit_price) + " each"),
    "",
    "Order total: " + currency.format(order.total),
  ];
  const blob = new Blob(["\uFEFF", lines.join("\r\n"), "\r\n"], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "servezy-order-" + order.id + ".txt";
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export default function OrdersPage() {
  const navigate = useNavigate();
  const [openingBill, setOpeningBill] = useState("");
  const [billError, setBillError] = useState<{ orderId: string; message: string }>();
  const billRequest = useRef(false);
  const { session, refreshMenu } = useBackend();
  const { cartItems, addItemsToCart } = useCart();
  const reorderPending = useRef(false);
  const [busyOrder, setBusyOrder] = useState("");
  const [reorderResult, setReorderResult] = useState<{ orderId: string; userId?: string; message: string; showCart?: boolean }>();
  const userId = session?.user.id;
  const [filter, setFilter] = useState<OrderFilter>("all");
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ userId: string; attempt: number; orders: Order[]; error: boolean }>();
  const currentResult = result?.userId === userId && result?.attempt === attempt ? result : undefined;
  const visibleOrders = currentResult?.orders.filter((order) => {
    if (filter === "all") return true;
    if (filter === "active") return order.status === "placed" || order.status === "preparing" || order.status === "out_for_delivery";
    return order.status === filter;
  }) ?? [];

  useEffect(() => {
    if (!userId) return;
    const accountId = userId;
    const controller = new AbortController();
    let loading = false;
    async function load() {
      if (loading || controller.signal.aborted) return;
      loading = true;
      try {
        const { data, error } = await supabase.from("orders")
          .select("id,status,total,created_at,is_takeaway,is_counter,acceptance,order_items(dish_id,dish_name,quantity,unit_price,addon_ids)")
          .eq("user_id", userId).order("created_at", { ascending: false })
          .abortSignal(controller.signal).overrideTypes<Order[], { merge: false }>();
        if (!controller.signal.aborted) setResult({ userId: accountId, attempt, orders: data ?? [], error: Boolean(error) });
      } catch {
        if (!controller.signal.aborted) setResult({ userId: accountId, attempt, orders: [], error: true });
      } finally {
        loading = false;
      }
    }
    function refreshVisible() {
      if (document.visibilityState === "visible") void load();
    }
    void load();
    const timer = window.setInterval(refreshVisible, 10000);
    document.addEventListener("visibilitychange", refreshVisible);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshVisible);
    };
  }, [userId, attempt]);

  async function openBill(order: Order) {
    if (billRequest.current) return;
    billRequest.current = true;
    setOpeningBill(order.id);
    setBillError(undefined);
    try {
      const { data, error } = await supabase.rpc("servezy_my_pickup_tracking", { p_order_id: order.id });
      if (error || typeof data !== "string") throw error ?? new Error("Bill unavailable");
      navigate("/order-success#track=" + data);
    } catch {
      setBillError({ orderId: order.id, message: "Could not open this bill. Try again." });
    } finally { billRequest.current = false; setOpeningBill(""); }
  }

  async function orderAgain(order: Order) {
    if (reorderPending.current) return;
    reorderPending.current = true;
    setBusyOrder(order.id);
    setReorderResult(undefined);
    try {
      const menu = await refreshMenu();
      if (!menu) {
        setReorderResult({ orderId: order.id, userId, message: "Could not check the menu. Try again." });
        return;
      }
      const dishes = new Map(menu.map((dish) => [dish.id, dish]));
      const quantities = new Map(cartItems.map((item) => [cartLineKey(item), item.quantity]));
      const additions: CartItem[] = [];
      let changed = false;
      const unavailable: string[] = [];
      const limited: string[] = [];
      for (const item of order.order_items) {
        const dish = dishes.get(item.dish_id);
        const addonIds = [...(item.addon_ids ?? [])].sort();
        const food = dish && foodWithAddons(dish, addonIds);
        if (!food?.isAvailable) {
          unavailable.push(item.dish_name);
          continue;
        }
        const line = { food, addonIds, quantity: item.quantity };
        const quantity = Math.min(item.quantity, 99 - (quantities.get(cartLineKey(line)) ?? 0));
        if (quantity < item.quantity) limited.push(food.name);
        if (quantity > 0) {
          quantities.set(cartLineKey(line), (quantities.get(cartLineKey(line)) ?? 0) + quantity);
          if (Number(item.unit_price) !== food.price) changed = true;
          additions.push({ ...line, quantity });
        }
      }
      if (additions.length) addItemsToCart(additions);
      const amount = additions.reduce((sum, line) => sum + line.food.price * line.quantity, 0);
      const notices = [additions.length ? "Added ₹" + amount.toFixed(2) + " to your cart." : "No items added."];
      if (changed) notices.push("Prices have changed since your last order. Review the cart before checkout.");
      if (unavailable.length) notices.push("Unavailable: " + unavailable.join(", ") + ".");
      if (limited.length) notices.push("Cart quantity limit: " + limited.join(", ") + ".");
      setReorderResult({ orderId: order.id, userId, message: notices.join(" "), showCart: additions.length > 0 });
    } finally {
      reorderPending.current = false;
      setBusyOrder("");
    }
  }

  return <main className="order-success-page order-history-page"><div className="success-card order-history-panel">
    <header className="order-history-heading"><h1>My Orders</h1>
    {Boolean(currentResult?.orders.length) && <label className="order-history-filter">
      Filter orders
      <select value={filter} onChange={(event) => setFilter(event.target.value as OrderFilter)}>
        <option value="all">All orders</option>
        <option value="active">Active</option>
        <option value="delivered">Completed</option>
        <option value="cancelled">Cancelled</option>
      </select>
    </label>}</header>
    {session === null && <p className="order-history-notice"><Link to="/login">Sign in to view your orders</Link></p>}
    {(session === undefined || (userId && !currentResult)) && <p className="order-history-notice" role="status">Loading orders…</p>}
    {currentResult && (currentResult.error ? <div>
      <p className="order-history-notice" role="alert">Could not load your orders.</p>
      <button className="back-home-btn" onClick={() => setAttempt((value) => value + 1)}>Try Again</button>
    </div> :
      currentResult.orders.length === 0 ? <p className="order-history-notice">You haven’t placed any orders yet.</p> :
      visibleOrders.length === 0 ? <p className="order-history-notice" role="status">No orders match this filter.</p> :
      visibleOrders.map((order) => <article key={order.id} className="delivery-info order-history-card">
        <div>
          <header className="order-card-header">
            <div>
              <h2><time dateTime={order.created_at}>{new Date(order.created_at).toLocaleDateString("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" })}</time></h2>
              {order.is_takeaway && <p className="order-reference">{order.is_counter ? "Counter pickup" : "Takeaway"} · <strong>#{order.id.slice(0, 8).toUpperCase()}</strong></p>}
              <p className="order-reference">Order ID <code>{order.id}</code></p>
            </div>
            <strong>₹{order.total.toFixed(2)}</strong>
          </header>
          <OrderTracking order={order} />
          <ul className="order-card-items">{order.order_items.map((item) => <li key={`${item.dish_id}:${item.addon_ids?.join(",") ?? ""}`}>
            <span>{item.quantity} × {item.dish_name}</span><span>₹{item.unit_price.toFixed(2)} each</span>
          </li>)}</ul>
          <div className="order-card-actions">
          <button className="order-again-button" type="button" disabled={Boolean(busyOrder) || !order.order_items.length} onClick={() => void orderAgain(order)}>
            {busyOrder === order.id ? "Checking menu…" : "Order Again"}
          </button>
          {order.is_takeaway && <button type="button" disabled={Boolean(openingBill)} onClick={() => void openBill(order)}>
            {openingBill === order.id ? "Opening bill…" : "View Bill & Track Order"}
          </button>}
          <button className="order-summary-download" type="button" onClick={() => downloadOrderSummary(order)}>
            Download Order Summary
          </button>
          </div>
          {billError?.orderId === order.id && <p className="order-history-notice" role="alert">{billError.message}</p>}
          {reorderResult?.orderId === order.id && reorderResult.userId === userId && <div className="order-history-notice">
            <p role="status">{reorderResult.message}</p>
            {reorderResult.showCart && <Link to="/cart">View Cart</Link>}
          </div>}
        </div>
      </article>))}
    <Link className="order-menu-link" to="/menu">Explore Menu</Link>
  </div></main>;
}
