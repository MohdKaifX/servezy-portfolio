import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, Navigate, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useBackend } from "../context/BackendContext";
import { supabase } from "../services/supabase";
import "./AdminPage.css";

type OrderStatus = "placed" | "preparing" | "out_for_delivery" | "delivered" | "cancelled";
type StaffOrderFilter = OrderStatus | "all" | "active";

const nextStatuses: Record<OrderStatus, OrderStatus[]> = {
  placed: ["preparing", "cancelled"],
  preparing: ["out_for_delivery", "cancelled"],
  out_for_delivery: ["delivered"],
  delivered: [],
  cancelled: [],
};

const statusLabels: Record<OrderStatus, string> = {
  placed: "Placed",
  preparing: "Preparing",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

function orderStatusLabel(status: OrderStatus, order: Pick<StaffOrder, "acceptance" | "is_takeaway" | "table_label">) {
  if (order.acceptance === "pending") return "Awaiting Acceptance";
  if (order.acceptance === "rejected") return "Rejected";
  if (order.is_takeaway && status === "out_for_delivery") return "Ready for Pickup";
  if (order.is_takeaway && status === "delivered") return "Collected";
  if (order.table_label && status === "out_for_delivery") return "Ready";
  if (order.table_label && status === "delivered") return "Served";
  return statusLabels[status];
}

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });

type StaffOrder = {
  id: string;
  customer_name: string;
  table_label?: string | null;
  is_takeaway?: boolean;
  is_counter?: boolean;
  acceptance?: "pending" | "accepted" | "rejected" | null;
  payment_method?: "cash" | "upi" | null;
  paid_at?: string | null;
  is_test?: boolean;
  pickup_at?: string | null;
  estimated_pickup_from?: string | null;
  estimated_pickup_until?: string | null;
  phone: string;
  address: string;
  instructions: string;
  total: number;
  status: OrderStatus;
  created_at: string;
  items: { name: string; quantity: number; price: number }[] | null;
};

type KitchenTicket = Pick<StaffOrder, "id" | "status" | "acceptance" | "is_counter" | "is_takeaway" |
  "created_at" | "pickup_at" | "estimated_pickup_from" | "estimated_pickup_until" | "instructions"> & {
  items: { name: string; quantity: number }[] | null;
};

type Category = { id: number; name: string; is_visible: boolean };
type Dish = {
  id: number | null;
  category_id: number;
  name: string;
  description: string;
  price: number;
  image: string;
  emoji: string;
  rating: string;
  is_available: boolean;
  prep_minutes: number;
  is_visible: boolean;
  dietary_label?: string;
  ingredients?: string;
  allergen_notes?: string;
};
type MenuStatus = "all" | "available" | "sold-out" | "hidden";

type StaffMenu = { categories: Category[]; dishes: Dish[] };
type Sales = {
  first_date: string;
  last_date: string;
  orders: number;
  delivered: number;
  revenue: number;
  popular: { name: string; quantity: number }[];
  daily?: { day: string; orders: number; delivered: number; revenue: number }[];
};

function useStaffData<T>(
  procedure: string,
  { offset, autoRefresh = false, status, orderId, days, firstDate, lastDate, refreshVersion }: {
    offset?: number;
    autoRefresh?: boolean;
    status?: StaffOrderFilter;
    orderId?: string;
    days?: number;
    firstDate?: string;
    lastDate?: string;
    refreshVersion?: number;
  } = {},
) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{
    offset?: number; status?: StaffOrderFilter; orderId?: string; days?: number; firstDate?: string; lastDate?: string; data: T | null; error: string;
  }>();

  useEffect(() => {
    const controller = new AbortController();
    let loading = false;
    async function load() {
      if (loading || controller.signal.aborted) return;
      loading = true;
      try {
        const query = orderId
          ? (orderId.length === 8 ? supabase.rpc("servezy_staff_find_pickup_reference", { p_reference: orderId }) : supabase.rpc("servezy_staff_find_order", { p_order_id: orderId }))
          : supabase.rpc(procedure, firstDate && lastDate ? { p_first: firstDate, p_last: lastDate } : days !== undefined ? { p_days: days }
            : offset !== undefined ? { p_offset: offset, p_status: status } : undefined);
        const { data, error } = await query.abortSignal(controller.signal);
        if (!controller.signal.aborted) {
          setResult({ offset, status, orderId, days, firstDate, lastDate, data: (data ?? null) as T | null, error: error?.message ?? "" });
        }
      } catch {
        if (!controller.signal.aborted) setResult({ offset, status, orderId, days, firstDate, lastDate, data: null, error: "Connection failed." });
      } finally {
        loading = false;
      }
    }
    void load();
    const timer = autoRefresh ? window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 10000) : undefined;
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [procedure, offset, revision, autoRefresh, status, orderId, days, firstDate, lastDate, refreshVersion]);

  return {
    result: result && result.offset === offset && result?.status === status && result?.orderId === orderId && result?.days === days && result?.firstDate === firstDate && result?.lastDate === lastDate ? result : undefined,
    refresh: () => setRevision((value) => value + 1),
  };
}

export function AdminPage() {
  const { session, staffAccess, recovering } = useBackend();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(false);

  async function signOut() {
    setSigningOut(true);
    setSignOutError(false);
    try {
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) throw error;
      navigate("/admin/login", { replace: true });
    } catch {
      setSignOutError(true);
    } finally {
      setSigningOut(false);
    }
  }

  if (recovering) return <Navigate to="/reset-password" replace />;
  if (session === undefined || (session && staffAccess === "loading")) {
    return <main className="staff-access"><p role="status">Checking staff access…</p></main>;
  }
  if (!session || session.user.is_anonymous || staffAccess !== "allowed") {
    return <Navigate to="/admin/login" replace />;
  }

  return <div className="staff-workspace">
    <aside className="staff-sidebar">
      <Link to="/admin/orders" className="staff-workspace-brand">Servezy<span>.</span></Link>
      <nav className="staff-navigation" aria-label="Staff workspace">
        <NavLink to="/admin/orders">Orders</NavLink>
        <NavLink to="/admin/kitchen">Kitchen</NavLink>
        <NavLink to="/admin/menu">Menu Management</NavLink>
        <NavLink to="/admin/sales">Sales</NavLink>
        <NavLink to="/admin/tables">Counter QR</NavLink>
      </nav>
      <div className="staff-sidebar-footer">
        <Link to="/">Customer Site <span aria-hidden="true">↗</span></Link>
        <button type="button" disabled={signingOut} onClick={() => void signOut()}>
          {signingOut ? "Signing out…" : "Sign Out"}
        </button>
        {signOutError && <p role="alert">Could not sign out. Try again.</p>}
      </div>
    </aside>
    <main className="staff-page">
      <header className="staff-workspace-header"><h1>Restaurant Workspace</h1></header>
      <Outlet key={session.user.id} />
    </main>
  </div>;
}

function StaffOrderActions({ order, refresh, kitchen = false }: {
  order: Pick<StaffOrder, "id" | "status" | "acceptance" | "is_takeaway" | "table_label" | "paid_at" | "payment_method">;
  refresh: () => void; kitchen?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [method, setMethod] = useState<"cash" | "upi">("cash");
  const [message, setMessage] = useState("");
  const request = useRef(false);
  const paymentRequired = Boolean(order.is_takeaway && order.acceptance);
  const paid = Boolean(order.paid_at);
  const prepStatus = order.status === "placed" ? "preparing" : order.status === "preparing" ? "out_for_delivery" : null;

  async function submit(procedure: string, args: Record<string, unknown>) {
    if (request.current) return;
    request.current = true;
    setBusy(true);
    setMessage("");
    try {
      const { error } = await supabase.rpc(procedure, { p_id: order.id, ...args });
      if (error) { setMessage(error.message); return; }
      refresh();
    } catch {
      setMessage("Could not update this order. Try again.");
    } finally { request.current = false; setBusy(false); }
  }

  if (kitchen) {
    if (!prepStatus || order.acceptance === "pending" || order.acceptance === "rejected") return null;
    return <div className="staff-kitchen-action">
      <button type="button" className="staff-primary" disabled={busy}
        onClick={() => void submit("servezy_set_order_status", { p_current: order.status, p_next: prepStatus })}>
        {busy ? "Updating…" : prepStatus === "preparing" ? "Start Preparing" : "Mark Ready for Pickup"}
      </button>
      {message && <p className="staff-notice" role="alert">{message}</p>}
    </div>;
  }

  return <div className="staff-fulfillment">
    {paymentRequired && (order.status !== "cancelled" || paid) && <span className="staff-payment-tag" data-paid={paid}>
      {paid ? `Paid · ${order.payment_method === "upi" ? "UPI" : "Cash"}` : "Payment Pending"}
    </span>}
    {order.acceptance === "pending" ? <div className="staff-toolbar">
      <button type="button" className="staff-primary" disabled={busy} onClick={() => void submit("servezy_decide_pickup", { p_accept: true })}>Accept Order</button>
      <button type="button" className="staff-danger" disabled={busy} onClick={() => void submit("servezy_decide_pickup", { p_accept: false })}>Reject Order</button>
    </div> : <>
      {paymentRequired && !paid && order.acceptance === "accepted" && order.status !== "cancelled" && order.status !== "delivered" &&
        <form className="staff-toolbar staff-pay-entry" onSubmit={(event) => {
          event.preventDefault();
          void submit("servezy_record_pickup_payment", { p_method: method });
        }}>
          <label>Payment method<select value={method} disabled={busy} onChange={(event) => setMethod(event.target.value as "cash" | "upi")}>
            <option value="cash">Cash</option><option value="upi">UPI</option>
          </select></label>
          <button className="staff-primary" disabled={busy}>Mark as Paid</button>
        </form>}
      <div className="staff-toolbar staff-order-actions">
        {order.is_takeaway && prepStatus && (order.acceptance === "accepted" || !order.acceptance) &&
          <Link className="staff-kitchen-link" to="/admin/kitchen">Open Kitchen <span aria-hidden="true">→</span></Link>}
        {nextStatuses[order.status].filter((status) =>
          (status !== "cancelled" || !paid) && (!order.is_takeaway || status !== prepStatus)).map((status) =>
          <button key={status} type="button" className={status === "cancelled" ? "staff-danger" : "staff-primary"}
            disabled={busy || (status === "delivered" && paymentRequired && !paid)} onClick={() => void submit("servezy_set_order_status", { p_current: order.status, p_next: status })}>
            {status === "cancelled" ? "Cancel Order" : status === "delivered" ? (order.is_takeaway ? "Mark Collected" : order.table_label ? "Mark Served" : "Mark Delivered") : orderStatusLabel(status, order)}
          </button>)}
      </div>
    </>}
    {message && <p className="staff-notice" role="alert">{message}</p>}
  </div>;
}

const kitchenLanes = [
  { status: "placed", label: "To Prepare", empty: "No accepted orders waiting." },
  { status: "preparing", label: "Preparing", empty: "Nothing is being prepared." },
  { status: "out_for_delivery", label: "Ready for Pickup", empty: "No orders waiting at the counter." },
] as const;
const kitchenDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
const kitchenTime = new Intl.DateTimeFormat("en-IN", { timeStyle: "short", timeZone: "Asia/Kolkata" });

function KitchenLane({ status, label, empty, refreshVersion, refreshBoard }: typeof kitchenLanes[number] & {
  refreshVersion: number; refreshBoard: () => void;
}) {
  const [offset, setOffset] = useState(0);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const { result } = useStaffData<KitchenTicket[]>("servezy_staff_kitchen", { offset, status, autoRefresh: true, refreshVersion });
  return <section className="staff-kitchen-lane" aria-label={label}>
    <h3>{label}</h3>
    {!result ? <p role="status">Loading…</p> : result.error ? <p role="alert">{result.error}</p> : <>
      {!result.data?.length && <p className="staff-kitchen-empty">{offset ? "No orders on this page." : empty}</p>}
      {result.data?.slice(0, 25).map((order) => <article className="staff-card staff-kitchen-card" key={order.id}>
        <header className="staff-card-heading"><h4>#{order.id.slice(0, 8).toUpperCase()}</h4><time dateTime={order.created_at}>{kitchenDate.format(new Date(order.created_at))} IST</time></header>
        <p className="staff-kitchen-age">Placed {Math.max(0, Math.floor((now - new Date(order.created_at).getTime()) / 60_000)) >= 60
          ? `${Math.floor((now - new Date(order.created_at).getTime()) / 3_600_000)}h ago`
          : `${Math.max(0, Math.floor((now - new Date(order.created_at).getTime()) / 60_000))}m ago`}</p>
        {now - new Date(order.pickup_at || order.created_at).getTime() > 3_600_000 &&
          <p className="staff-kitchen-instructions"><strong>Check old order</strong> Confirm it is still required before preparation.</p>}
        <p>{order.is_counter ? "Counter pickup" : "Takeaway"} · {order.pickup_at
          ? new Date(order.pickup_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) + " IST" : "As soon as ready"}</p>
        {status !== "out_for_delivery" && order.estimated_pickup_from && order.estimated_pickup_until &&
          <p className="staff-kitchen-eta">Estimated pickup {kitchenTime.formatRange(new Date(order.estimated_pickup_from), new Date(order.estimated_pickup_until))} IST</p>}
        <ul className="staff-kitchen-items">{order.items?.map((item, index) => <li key={index}><strong>{item.quantity}×</strong><span>{item.name}</span></li>)}</ul>
        {order.instructions && <p className="staff-kitchen-instructions"><strong>Instructions</strong> {order.instructions}</p>}
        <StaffOrderActions order={order} kitchen refresh={refreshBoard} />
      </article>)}
      {(offset > 0 || (result.data?.length ?? 0) > 25) && <div className="staff-toolbar staff-pagination">
        <button type="button" onClick={() => setOffset(offset - 25)} disabled={offset === 0}>Previous</button>
        <button type="button" onClick={() => setOffset(offset + 25)} disabled={(result.data?.length ?? 0) <= 25}>Next</button>
      </div>}
    </>}
  </section>;
}

export function AdminKitchen() {
  const [refreshVersion, setRefreshVersion] = useState(0);
  const refreshBoard = () => setRefreshVersion((version) => version + 1);
  return <section className="staff-kitchen"><header className="staff-toolbar staff-section-heading">
    <div><h2>Kitchen</h2><p>Prepare accepted orders and mark them ready for the counter.</p></div>
    <button type="button" onClick={refreshBoard}>Refresh</button>
  </header><div className="staff-kitchen-board">
    {kitchenLanes.map((lane) => <KitchenLane key={lane.status} {...lane} refreshVersion={refreshVersion} refreshBoard={refreshBoard} />)}
  </div></section>;
}

const ordersPerPage = 10;

function ring(audio: AudioContext) {
  for (const [delay, pitch] of [[0, 660], [0.18, 880]]) {
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    const start = audio.currentTime + delay;
    tone.frequency.value = pitch;
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(0.1, start + 0.015);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.29);
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + 0.3);
  }
}

function OrderAlert({ orders, active }: { orders?: StaffOrder[] | null; active: boolean }) {
  const audio = useRef<AudioContext | null>(null);
  const seen = useRef<Set<string> | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => () => { void audio.current?.close(); }, []);
  useEffect(() => {
    if (!active || !enabled) { seen.current = null; return; }
    if (!orders) return;
    const previous = seen.current;
    if (previous && orders.some(order => order.acceptance === "pending" && !previous.has(order.id)) && audio.current) {
      ring(audio.current);
    }
    seen.current = new Set(orders.map(order => order.id));
  }, [orders, active, enabled]);

  async function toggle() {
    if (enabled) { setEnabled(false); return; }
    try {
      const context = audio.current ??= new AudioContext();
      await context.resume();
      ring(context);
      setEnabled(true);
      setFailed(false);
    } catch { setFailed(true); }
  }
  return <div className="staff-order-alert">
    <button type="button" aria-pressed={enabled} onClick={toggle}>
      Order sound · {enabled ? "On" : "Off"}
    </button>
    {enabled && <small> {active ? "Keep this tab visible for alerts" : "Paused · return to All orders, page 1"}</small>}
    {failed && <span role="status"> Sound unavailable</span>}
  </div>;
}

export function AdminOrders() {
  const [offset, setOffset] = useState(0);
  const [statusFilter, setStatusFilter] = useState<StaffOrderFilter>("all");
  const [search, setSearch] = useState("");
  const [orderId, setOrderId] = useState("");
  const [searchError, setSearchError] = useState("");
  const [testOrderBusy, setTestOrderBusy] = useState<string>();
  const [testOrderError, setTestOrderError] = useState("");
  const { result, refresh } = useStaffData<StaffOrder[]>("servezy_staff_orders", { offset, autoRefresh: true, status: statusFilter, orderId });

  async function changeTestStatus(order: StaffOrder) {
    const isTest = !order.is_test;
    setTestOrderBusy(order.id);
    setTestOrderError("");
    try {
      const { error } = await supabase.rpc("servezy_set_test_order", { p_id: order.id, p_test: isTest });
      if (error) throw error;
      refresh();
    } catch {
      setTestOrderError("Could not update reporting status. Try again.");
    } finally {
      setTestOrderBusy(undefined);
    }
  }

  function searchOrders(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const orderId = search.trim().toLowerCase();
    if (!/^[0-9a-f]{8}(?:(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})?$/.test(orderId)) {
      setSearchError("Enter the order reference or full Order ID.");
      return;
    }
    setSearchError("");
    setOffset(0);
    setOrderId(orderId);
    refresh();
  }

  return <section>
    <div className="staff-toolbar staff-menu-filters staff-section-heading staff-orders-heading">
      <h2>Orders</h2>
      <OrderAlert orders={result?.data} active={!offset && !orderId && statusFilter === "all"} />
      <label>Order status<select disabled={Boolean(orderId)} value={statusFilter} onChange={(event) => {
        setStatusFilter(event.target.value as StaffOrderFilter);
        setOffset(0);
      }}>
        <option value="all">All orders</option>
        <option value="active">Active</option>
        {Object.entries(statusLabels).map(([status, label]) => <option value={status} key={status}>{status === "out_for_delivery" ? "Ready / Out for delivery" : status === "delivered" ? "Fulfilled" : label}</option>)}
      </select></label>
      <button onClick={refresh}>Refresh</button>
    </div>
    <form className="staff-toolbar staff-menu-filters staff-search-form" onSubmit={searchOrders}>
      <label>Order reference or ID<input type="search" maxLength={64} value={search} onChange={(event) => {
        setSearch(event.target.value);
        setSearchError("");
      }} /></label>
      <button className="staff-primary" type="submit">Find Order</button>
      {(search || orderId) && <button type="button" onClick={() => {
        setSearch("");
        setOrderId("");
        setSearchError("");
        setOffset(0);
      }}>Clear Search</button>}
    </form>
    {searchError && <p className="staff-notice" role="alert">{searchError}</p>}
    {testOrderError && <p className="staff-notice" role="alert">{testOrderError}</p>}
    {!result ? <p className="staff-notice" role="status">Loading orders…</p> :
      result.error ? <p className="staff-notice" role="alert">{result.error}</p> :
      <>
        {result.data?.length === 0 && <p className="staff-notice staff-empty-state" role="status">{orderId ? "No order found for that ID." : "No orders match this status on this page."}</p>}
        <div className="staff-grid staff-order-grid">
          {result.data?.slice(0, orderId ? undefined : ordersPerPage).map((order) => <article className="staff-card" key={order.id}>
            <header className="staff-card-heading">
              <div><h3>{order.is_counter ? "Counter pickup" : order.table_label ?? order.customer_name}</h3><time dateTime={order.created_at}>{new Date(order.created_at).toLocaleString("en-IN")}</time></div>
              <strong className="staff-order-total">{money.format(order.total)}</strong>
            </header>
            {order.is_test && <p className="staff-payment-tag">Test order · excluded from reports</p>}
            <div className="staff-toolbar staff-reporting-action"><button type="button" disabled={Boolean(testOrderBusy)}
              onClick={() => void changeTestStatus(order)}>{order.is_test ? "Include in reports" : "Mark as test order"}</button></div>
            <p><span className="staff-tag" data-status={order.status}>{orderStatusLabel(order.status, order)}</span></p>
            <p className="staff-reference">{order.is_takeaway && <>Order reference <strong>{order.id.slice(0, 8).toUpperCase()}</strong> · </>}Order ID <code>{order.id}</code></p>
            <dl className="staff-delivery-details">
              {order.is_takeaway ? <><dt>Order type</dt><dd>{order.is_counter ? "Counter pickup" : "Takeaway"}</dd><dt>Pickup (IST)</dt><dd>{order.pickup_at ? new Date(order.pickup_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : "As soon as ready"}</dd></> : order.table_label ? <><dt>Order type</dt><dd>Dine-in</dd></> : <>
                <dt>Phone</dt><dd>{order.phone}</dd>
                <dt>Address</dt><dd>{order.address}</dd>
              </>}
              {order.instructions && <><dt>Instructions</dt><dd>{order.instructions}</dd></>}
            </dl>
            <ul>{order.items?.map((item, index) => <li key={index}>{item.quantity} × {item.name} · {money.format(item.price)} each</li>)}</ul>
            <StaffOrderActions order={order} refresh={refresh} />
          </article>)}
        </div>
        {!orderId && <div className="staff-toolbar staff-pagination">
          <button disabled={offset === 0} onClick={() => setOffset((value) => value - ordersPerPage)}>Previous</button>
          <span>Page {offset / ordersPerPage + 1}</span>
          <button disabled={(result.data?.length ?? 0) <= ordersPerPage} onClick={() => setOffset((value) => value + ordersPerPage)}>Next</button>
        </div>}
      </>}
  </section>;
}

function CategoryManager({ categories, refresh }: { categories: Category[]; refresh: () => void }) {
  const { refreshMenu } = useBackend();
  const [draft, setDraft] = useState<{ id: number | null; name: string; is_visible: boolean }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || busy) return;
    setBusy(true);
    setError("");
    try {
      const { error: saveError } = await supabase.rpc("servezy_save_category", {
        p_id: draft.id, p_name: draft.name, p_visible: draft.is_visible,
      });
      if (saveError) {
        setError(saveError.message);
        return;
      }
      setDraft(undefined);
      refresh();
      void refreshMenu();
    } catch {
      setError("Could not save the category. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return <details className="staff-card staff-category-panel">
    <summary>Manage Categories</summary>
    <div className="staff-toolbar">
      <button disabled={busy} onClick={() => {
        setDraft({ id: null, name: "", is_visible: true });
        setError("");
      }}>Add Category</button>
    </div>
    {draft && <form className="staff-form" onSubmit={save}>
      <h3>{draft.id === null ? "New Category" : "Edit Category"}</h3>
      <label>Category name<input required maxLength={40} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></label>
      <label><input type="checkbox" checked={draft.is_visible} onChange={(event) => setDraft({ ...draft, is_visible: event.target.checked })} /> Show this category and its dishes on the menu</label>
      {error && <p role="alert">{error}</p>}
      <div className="staff-toolbar">
        <button className="staff-primary" disabled={busy}>Save Category</button>
        <button type="button" disabled={busy} onClick={() => setDraft(undefined)}>Cancel</button>
      </div>
    </form>}
    <ul>
      {categories.map((category) => <li className="staff-toolbar" key={category.id}>
        <span>{category.name} · {category.is_visible ? "Visible" : "Hidden"}</span>
        <button disabled={busy} onClick={() => {
          setDraft(category);
          setError("");
        }}>Edit {category.name} category</button>
      </li>)}
    </ul>
  </details>;
}

const dishPhotoTypes: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif",
};
const dishPhotoMaxBytes = 5 * 1024 * 1024;

export function AdminMenu() {
  const { refreshMenu, session } = useBackend();
  const { result, refresh } = useStaffData<StaffMenu>("servezy_staff_menu");
  const [draft, setDraft] = useState<Dish>();
  const [photo, setPhoto] = useState<File>();
  const [preview, setPreview] = useState("");
  const uploadedPhoto = useRef<{ file: File; url: string } | undefined>(undefined);
  const savingDish = useRef(false);
  const dishEditor = useRef<HTMLFormElement>(null);
  const editingKey = draft?.id;

  useEffect(() => {
    if (editingKey !== undefined) dishEditor.current?.scrollIntoView({ block: "start" });
  }, [editingKey]);

  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  function selectPhoto(file: File | undefined) {
    setPhoto(undefined);
    setPreview("");
    uploadedPhoto.current = undefined;
    if (file && (!dishPhotoTypes[file.type] || !file.size || file.size > dishPhotoMaxBytes)) {
      setMessage("Choose a JPG, PNG, WebP or AVIF photo up to 5 MB.");
      return;
    }
    setPhoto(file);
    if (file) setPreview(URL.createObjectURL(file));
    setMessage("");
  }
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [menuStatus, setMenuStatus] = useState<MenuStatus>("all");
  const menu = result?.data;
  const visibleCategoryIds = new Set(menu?.categories.filter((category) => category.is_visible).map((category) => category.id));
  function dishStatus(dish: Dish): Exclude<MenuStatus, "all"> {
    if (!dish.is_visible || !visibleCategoryIds.has(dish.category_id)) return "hidden";
    return dish.is_available ? "available" : "sold-out";
  }
  const visibleDishes = menu?.dishes.filter((dish) =>
    dish.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()) &&
    (!categoryId || String(dish.category_id) === categoryId) &&
    (menuStatus === "all" || dishStatus(dish) === menuStatus)
  ) ?? [];
  const statusText = { available: "Available", "sold-out": "Sold out", hidden: "Hidden" };
  const availabilityPending = useRef(false);
  const [availabilityBusy, setAvailabilityBusy] = useState<number>();
  const [availabilityMessage, setAvailabilityMessage] = useState("");

  async function updateAvailability(dish: Dish) {
    if (dish.id === null || availabilityPending.current) return;
    availabilityPending.current = true;
    setAvailabilityBusy(dish.id);
    setAvailabilityMessage("");
    try {
      const { error } = await supabase.rpc("servezy_set_dish_availability", {
        p_id: dish.id, p_available: !dish.is_available,
      });
      if (error) throw error;
      setAvailabilityMessage(dish.name + (dish.is_available ? " marked sold out." : " marked available."));
      refresh();
      void refreshMenu();
    } catch (error) {
      setAvailabilityMessage(error && typeof error === "object" && "message" in error
        ? String(error.message) : "Could not update availability. Try again.");
    } finally {
      availabilityPending.current = false;
      setAvailabilityBusy(undefined);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || savingDish.current || !session) return;
    savingDish.current = true;
    setBusy(true);
    setMessage("");
    try {
      let image = draft.image.trim();
      if (photo) {
        if (uploadedPhoto.current?.file !== photo) {
          const storage = supabase.storage.from("dish-photos");
          const objectPath = session.user.id + "/" + crypto.randomUUID() + "." + dishPhotoTypes[photo.type];
          const { error: uploadError } = await storage.upload(objectPath, photo, {
            contentType: photo.type, cacheControl: "31536000", upsert: false,
          });
          if (uploadError) throw uploadError;
          const { data } = storage.getPublicUrl(objectPath);
          uploadedPhoto.current = { file: photo, url: data.publicUrl };
        }
        image = uploadedPhoto.current.url;
      }
      const { error } = await supabase.rpc("servezy_save_dish_details", {
        p_id: draft.id, p_category: draft.category_id, p_name: draft.name,
        p_description: draft.description, p_price: draft.price, p_image: image,
        p_emoji: draft.emoji, p_rating: draft.rating, p_available: draft.is_available, p_visible: draft.is_visible,
        p_prep_minutes: draft.prep_minutes, p_dietary_label: draft.dietary_label ?? "unverified",
        p_ingredients: draft.ingredients ?? "", p_allergen_notes: draft.allergen_notes ?? "",
      });
      if (error) {
        setMessage(error.message);
        return;
      }
      setDraft(undefined);
      selectPhoto(undefined);
      refresh();
      void refreshMenu();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not upload the photo or save the dish. Try again.");
    } finally {
      savingDish.current = false;
      setBusy(false);
    }
  }

  return <section>
    <div className="staff-toolbar staff-section-heading">
      <h2>Menu</h2>
      <button className="staff-primary" disabled={!menu?.categories.length || busy} onClick={() => {
        const category = menu?.categories.find((item) => item.is_visible) ?? menu?.categories[0];
        if (category) setDraft({ id: null, category_id: category.id, name: "", description: "", price: Number.NaN,
          image: "", emoji: "🍽️", rating: "0", is_available: false, is_visible: false, prep_minutes: 10, dietary_label: "unverified", ingredients: "", allergen_notes: "" });
        selectPhoto(undefined);
      }}>Add Dish</button>
    </div>
    {availabilityMessage && <p className="staff-notice" role="status">{availabilityMessage}</p>}
    {!result && <p className="staff-notice" role="status">Loading menu…</p>}
    {result?.error && <div><p role="alert">{result.error}</p><button onClick={refresh}>Try Again</button></div>}
    {menu && <CategoryManager categories={menu.categories} refresh={refresh} />}
    {draft && menu && <form ref={dishEditor} className="staff-card staff-form staff-dish-form" onSubmit={save}>
      <h3>{draft.id === null ? "Add Dish" : "Edit Dish"}</h3>
      <label className="staff-wide">Name<input required maxLength={100} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
      <label className="staff-wide">Description<textarea required maxLength={800} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></label>
      <label>Category<select value={draft.category_id} onChange={(e) => setDraft({ ...draft, category_id: Number(e.target.value) })}>
        {menu.categories.map((c) => <option value={c.id} key={c.id}>{c.name}{c.is_visible ? "" : " (hidden)"}</option>)}
      </select></label>
      <label>Price in ₹<input required type="number" min={draft.is_available || draft.is_visible ? "0.01" : "0"} max="99999999.99" step="0.01" value={Number.isFinite(draft.price) ? draft.price : ""} onChange={(e) => setDraft({ ...draft, price: e.target.valueAsNumber })} /><small>Enter a positive price to publish or make available. Zero is allowed for hidden drafts only.</small></label>
      <label>Dietary label<select value={draft.dietary_label ?? "unverified"} onChange={e => setDraft({ ...draft, dietary_label: e.target.value })}>
        <option value="unverified">Not verified</option><option value="vegetarian">Vegetarian</option>
        <option value="non-vegetarian">Non-vegetarian</option><option value="vegan">Vegan</option>
      </select></label>
      <label className="staff-wide">Verified ingredients<textarea maxLength={800} value={draft.ingredients ?? ""} onChange={e => setDraft({ ...draft, ingredients: e.target.value })} /></label>
      <label className="staff-wide">Verified allergens / cross-contact<textarea maxLength={500} value={draft.allergen_notes ?? ""} onChange={e => setDraft({ ...draft, allergen_notes: e.target.value })} /></label>
      <label>Prep time (minutes)<input required type="number" min="1" max="120" step="1" value={Number.isFinite(draft.prep_minutes) ? draft.prep_minutes : ""} onChange={(e) => setDraft({ ...draft, prep_minutes: e.target.valueAsNumber })} /></label>
      <div className="staff-photo-panel staff-wide"><div>
      <label>Upload Photo<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={busy} onChange={(event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        selectPhoto(file);
      }} /></label>
      <p className="staff-photo-help">JPG, PNG, WebP or AVIF, up to 5 MB.</p>
      {photo && <p>{photo.name} <button type="button" disabled={busy} onClick={() => selectPhoto(undefined)}>Use Image URL Instead</button></p>}
      <label>HTTPS image URL<input required={!photo} disabled={Boolean(photo) || busy} type="url" pattern="https://.*" maxLength={1500} value={draft.image} onChange={(e) => setDraft({ ...draft, image: e.target.value })} /></label>
      </div>{(preview || draft.image) && <img className="staff-photo-preview" src={preview || draft.image} alt="Dish photo preview" />}</div>
      <label>Emoji<input required maxLength={16} value={draft.emoji} onChange={(e) => setDraft({ ...draft, emoji: e.target.value })} /></label>
      <label>Rating (0–5)<input required type="number" min="0" max="5" step="0.1" value={draft.rating} onChange={(e) => setDraft({ ...draft, rating: e.target.value })} /></label>
      <label><input type="checkbox" checked={draft.is_available} onChange={(e) => setDraft({ ...draft, is_available: e.target.checked })} /> Available to order</label>
      <label><input type="checkbox" checked={draft.is_visible} onChange={(e) => setDraft({ ...draft, is_visible: e.target.checked })} /> Visible on the menu</label>
      {message && <p className="staff-notice staff-wide" role="alert">{message}</p>}
      <div className="staff-toolbar"><button className="staff-primary" disabled={busy}>Save Dish</button><button disabled={busy} type="button" onClick={() => { setDraft(undefined); selectPhoto(undefined); }}>Cancel</button></div>
    </form>}
    {menu && <div className="staff-toolbar staff-menu-filters">
      <label>Search dishes<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
      <label>Category<select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
        <option value="">All categories</option>
        {menu.categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
      </select></label>
      <label>Availability<select value={menuStatus} onChange={(event) => setMenuStatus(event.target.value as MenuStatus)}>
        <option value="all">All statuses</option>
        <option value="available">Available</option>
        <option value="sold-out">Sold out</option>
        <option value="hidden">Hidden</option>
      </select></label>
    </div>}
    {menu && !visibleDishes.length && <p className="staff-notice staff-empty-state" role="status">No dishes match your filters.</p>}
    <div className="staff-grid staff-dish-grid">
      {visibleDishes.map((dish) => <article className="staff-card staff-dish-card" key={dish.id}>
        <div className="staff-dish-image" aria-hidden="true">
          <span>{dish.emoji}</span><img src={dish.image} alt="" loading="lazy" onError={(event) => { event.currentTarget.hidden = true; }} />
        </div>
        <div><h3>{dish.name}</h3><div className="staff-dish-details">
          <strong>{money.format(dish.price)}</strong>
          <span className="staff-tag" data-status={dishStatus(dish)}>{statusText[dishStatus(dish)]}</span>
        </div></div>
        <div className="staff-toolbar">
          <button disabled={busy || availabilityBusy !== undefined} onClick={() => { setDraft(dish); selectPhoto(undefined); }}>Edit {dish.name}</button>
          <button type="button" disabled={Boolean(draft) || busy || availabilityBusy !== undefined || dishStatus(dish) === "hidden"}
            aria-label={(dish.is_available ? "Mark sold out: " : "Mark available: ") + dish.name}
            onClick={() => void updateAvailability(dish)}>
            {availabilityBusy === dish.id ? "Updating…" : dish.is_available ? "Mark Sold Out" : "Mark Available"}
          </button>
        </div>
      </article>)}
    </div>
  </section>;
}

function exportSales(sales: Sales) {
  const rows = [
    ["Day (IST)", "Orders placed", "Orders fulfilled", "Fulfilled value (INR)"],
    ...(sales.daily ?? []).map(day => [day.day, day.orders, day.delivered, Number(day.revenue).toFixed(2)]),
    ["Total", sales.orders, sales.delivered, Number(sales.revenue).toFixed(2)],
  ];
  const csv = rows.map(row => row.join(",")).join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  link.download = "servezy-sales-" + sales.first_date + "-to-" + sales.last_date + ".csv";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function AdminSales() {
  const [days, setDays] = useState(1);
  const [today, setToday] = useState(() => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10));
  useEffect(() => {
    const timer = window.setInterval(() => setToday(new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10)), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const [dateDraft, setDateDraft] = useState({ first: today, last: today });
  const [dateRange, setDateRange] = useState({ first: today, last: today });
  const [dateError, setDateError] = useState("");
  const [hoveredDay, setHoveredDay] = useState<string>();
  const [selectedDay, setSelectedDay] = useState<string>();
  const { result, refresh } = useStaffData<Sales>(days === 0 ? "servezy_sales_range" : "servezy_sales_period", { days: days || undefined, firstDate: days === 0 ? dateRange.first : undefined, lastDate: days === 0 ? dateRange.last : undefined, autoRefresh: true });
  const sales = result?.data;
  const allDaily = [...(sales?.daily ?? [])].sort((a, b) => a.day.localeCompare(b.day));
  const daily = allDaily.slice(-31);
  const peak = Math.max(1, ...daily.map((day) => day.revenue));
  const activeIndex = daily.findIndex(day => day.day === (hoveredDay ?? selectedDay));
  const activeDay = daily[activeIndex];
  const highestQuantity = Math.max(1, ...(sales?.popular.map((dish) => dish.quantity) ?? []));
  return <section className="staff-sales" aria-labelledby="staff-sales-heading">
    <header className="staff-sales-header">
      <div>
        <h1 id="staff-sales-heading">Sales overview</h1>
        {sales && <p className="staff-period"><time dateTime={sales.first_date}>{sales.first_date}</time>{sales.first_date !== sales.last_date && <> to <time dateTime={sales.last_date}>{sales.last_date}</time></>} · IST</p>}
      </div>
      <div className="staff-sales-controls">
      <button type="button" disabled={!sales} onClick={() => sales && exportSales(sales)}>Export CSV</button>
      <label>Sales period<select value={days} onChange={(event) => { setDays(Number(event.target.value)); setHoveredDay(undefined); setSelectedDay(undefined); }}>
        <option value={1}>Today</option>
        <option value={7}>Last 7 days</option>
        <option value={30}>Last 30 days</option>
        <option value={0}>Custom dates</option>
      </select></label>
      <button type="button" onClick={refresh}>Refresh</button>
      </div>
    </header>
    {days === 0 && <form className="staff-toolbar staff-menu-filters" onSubmit={event => {
      event.preventDefault();
      if (!dateDraft.first || !dateDraft.last || dateDraft.first > dateDraft.last || dateDraft.last > today ||
        Date.parse(dateDraft.last) - Date.parse(dateDraft.first) > 365 * 86_400_000) {
        setDateError("Choose a valid date range of up to 366 days, ending today or earlier.");
        return;
      }
      setDateError(""); setDateRange(dateDraft); setHoveredDay(undefined); setSelectedDay(undefined);
    }}>
      <label>From (IST)<input type="date" required max={dateDraft.last || today} value={dateDraft.first} onChange={event => { setDateDraft({ ...dateDraft, first: event.target.value }); setDateError(""); }} /></label>
      <label>To (IST)<input type="date" required min={dateDraft.first} max={today} value={dateDraft.last} onChange={event => { setDateDraft({ ...dateDraft, last: event.target.value }); setDateError(""); }} /></label>
      <button className="staff-primary" type="submit">Apply dates</button>
      {dateError && <p role="alert">{dateError}</p>}
    </form>}
    <p className="staff-period">Orders marked as tests are excluded from results and CSV exports.</p>
    {!result && <p className="staff-notice" role="status">Loading sales…</p>}
    {result?.error && <p className="staff-notice" role="alert">{result.error}</p>}
    {sales && <>
      <div className="staff-grid staff-sales-metrics">
        <article className="staff-card"><h3>Orders placed</h3><p>{sales.orders}</p></article>
        <article className="staff-card"><h3>Orders fulfilled</h3><p>{sales.delivered}</p></article>
        <article className="staff-card staff-sales-value"><h3>Fulfilled order value</h3><p>{money.format(sales.revenue)}</p></article>
      </div>
      {daily.length > 0 && <section className="staff-card sales-trend">
        <h3>Fulfilled value by day</h3>
        {allDaily.length > daily.length && <p className="staff-period">Chart shows the latest 31 days. Daily breakdown and CSV cover the full date range.</p>}
        <p>Average fulfilled order · {sales.delivered ? money.format(sales.revenue / sales.delivered) : "—"}</p>
        <div className="trend-tooltip-slot">
          {activeDay && <div className="trend-tooltip" role="status"
            style={{ left: `clamp(0px, ${100 * (activeIndex + 0.5) / daily.length}% - 5rem, 100% - 10rem)` }}>
            <time dateTime={activeDay.day}>{activeDay.day}</time>
            <strong>{money.format(activeDay.revenue)}</strong>
          </div>}
        </div>
        <div className="trend-bars" role="group" aria-label="Daily fulfilled order values">
          {daily.map((day) => <button type="button" key={day.day} className="trend-bar"
            aria-label={day.day + " · " + money.format(day.revenue)}
            aria-pressed={selectedDay === day.day}
            data-active={activeDay?.day === day.day}
            onPointerEnter={(event) => { if (event.pointerType === "mouse") setHoveredDay(day.day); }}
            onPointerLeave={() => setHoveredDay(undefined)}
            onFocus={() => setHoveredDay(day.day)}
            onBlur={() => setHoveredDay(undefined)}
            onClick={() => setSelectedDay(day.day)}>
            <span className="trend-bar-fill" aria-hidden="true"
              style={{ height: (100 * day.revenue / peak) + "%" }} />
          </button>)}
        </div>
        <div className="trend-dates"><span>{daily[0].day}</span>{daily.length > 1 && <span>{daily.at(-1)?.day}</span>}</div>
      </section>}
      <div className="staff-sales-report">
      {sales.daily && <section className="staff-card">
        <h3 id="daily-sales-heading">Daily Breakdown</h3>
        <div className="staff-sales-table" role="region" aria-labelledby="daily-sales-heading" tabIndex={0}>
          <table aria-labelledby="daily-sales-heading">
            <thead><tr><th scope="col">Date</th><th scope="col">Placed</th><th scope="col">Fulfilled</th><th scope="col">Order value</th></tr></thead>
            <tbody>{sales.daily.map((day) => <tr key={day.day}>
              <th scope="row"><time dateTime={day.day}>{day.day}</time></th>
              <td>{day.orders}</td><td>{day.delivered}</td><td>{money.format(day.revenue)}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </section>}
      <section className="staff-card">
        <h3>Popular dishes</h3>
        <p className="staff-period">Ranked by quantity fulfilled</p>
        {sales.popular.length ? <ol className="staff-popular-list">{sales.popular.map((dish, i) => <li key={i}>
          <div><span>{dish.name}</span><strong>{dish.quantity}</strong></div>
          <div className="staff-sales-bar" aria-hidden="true"><span style={{ width: `${100 * dish.quantity / highestQuantity}%` }} /></div>
        </li>)}</ol> :
          <p>No dishes fulfilled in this period.</p>}
      </section>
      </div>
    </>}
  </section>;
}
