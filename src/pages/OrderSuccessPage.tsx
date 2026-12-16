import "./OrderSuccessPage.css";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { supabase } from "../services/supabase";

type Bill = {
  id: string; reference: string; total: number; createdAt: string; pickupAt: string | null; counter: boolean;
  acceptance?: "pending" | "accepted" | "rejected" | null;
  paymentMethod?: "cash" | "upi" | null;
  paidAt?: string | null;
  estimatedPickupFrom?: string | null;
  estimatedPickupUntil?: string | null;
  status?: "placed" | "preparing" | "out_for_delivery" | "delivered" | "cancelled";
  items: { name: string; quantity: number; unitPrice: number }[];
};

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const dateTime = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

const trackingSteps = [
  { key: "placed", label: "Order Accepted" },
  { key: "preparing", label: "Preparing" },
  { key: "out_for_delivery", label: "Ready for Pickup" },
  { key: "delivered", label: "Collected" },
] as const;

export default function OrderSuccessPage() {
  const { hash, state } = useLocation();
  const token = new URLSearchParams(hash.slice(1)).get("track");
  const validToken = token !== null && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(token);
  const initialBill = hash ? undefined : state?.bill as Bill | undefined;
  const [result, setResult] = useState<{ token: string; bill?: Bill; error?: string }>();
  const [retry, setRetry] = useState(0);
  const [updated, setUpdated] = useState(0);
  const [copied, setCopied] = useState("");
  const [sampleInvoice, setSampleInvoice] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const cancelRequest = useRef(false);
  const current = result?.token === token ? result : undefined;
  const bill = current?.bill ?? initialBill;
  const finished = bill?.status === "delivered" || bill?.status === "cancelled";
  const cancelUntil = validToken && bill?.status === "placed" && !bill.paidAt
    ? Date.parse(bill.createdAt) + 60_000 : 0;
  const secondsLeft = Math.max(0, Math.ceil((cancelUntil - now) / 1000));

  useEffect(() => {
    if (cancelUntil <= Date.now()) return;
    const timer = window.setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (time >= cancelUntil) window.clearInterval(timer);
    }, 250);
    return () => window.clearInterval(timer);
  }, [cancelUntil]);

  useEffect(() => {
    if (!token || !validToken || finished) return;
    const controller = new AbortController();
    let loading = false;
    async function refresh() {
      if (document.hidden || loading || controller.signal.aborted || !token) return;
      loading = true;
      try {
        const { data, error } = await supabase.rpc("servezy_track_pickup", { p_token: token }).abortSignal(AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]));
        if (error) throw error;
        if (!controller.signal.aborted) {
          setNow(Date.now());
          if (data) setUpdated(Date.now());
          setResult((previous) => previous?.token === token && previous.bill?.status === "cancelled"
          ? previous : { token, bill: (data as Bill | null) ?? undefined,
            error: data ? undefined : "This tracking link could not be found." });
        }
      } catch {
        if (!controller.signal.aborted) setResult((previous) => ({ token,
          bill: previous?.token === token ? previous.bill : undefined,
          error: "Could not refresh the order. Try again." }));
      } finally { loading = false; }
    }
    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 8000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [token, validToken, finished, retry]);

  if (!bill?.id || !Array.isArray(bill.items)) {
    if (!token) return <Navigate to="/menu" replace />;
    return <main className="order-success-page"><section className="success-card">
      <h1>Track your order</h1>
      <p role="status">{!validToken ? "This tracking link is invalid." : current?.error ?? "Loading your order…"}</p>
      {validToken && current?.error && <button type="button" className="pickup-menu-button" onClick={() => setRetry((count) => count + 1)}>Retry</button>}
      <Link className="pickup-menu-button" to="/menu">Back to Menu</Link>
    </section></main>;
  }

  const status = bill.status ?? "placed";
  const activeStep = trackingSteps.findIndex((step) => step.key === status);
  const subtotalPaise = Math.round(bill.total * 100);
  const gstPaise = Math.round(subtotalPaise * 5 / 100);
  const eta = bill.acceptance === "accepted" && (status === "placed" || status === "preparing")
    && bill.estimatedPickupFrom && bill.estimatedPickupUntil
    ? dateTime.formatRange(new Date(bill.estimatedPickupFrom), new Date(bill.estimatedPickupUntil))
    : null;

  async function copyTrackingLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied("Tracking link copied.");
    } catch { setCopied("Copy the tracking link from your browser address bar."); }
  }

  async function cancelOrder() {
    if (!token || cancelRequest.current || cancelUntil <= Date.now()) return;
    cancelRequest.current = true;
    setCancelling(true);
    setCancelError("");
    try {
      const { data, error } = await supabase.rpc("servezy_cancel_my_pickup", { p_token: token });
      if (error || !data) throw error ?? new Error("Unable to cancel");
      setResult({ token, bill: data as Bill });
    } catch (error) {
      setCancelError(error && typeof error === "object" && "code" in error && error.code === "22023"
        ? "This order can no longer be cancelled online." : "Could not cancel this order. Please try again.");
      setRetry((count) => count + 1);
    } finally {
      cancelRequest.current = false;
      setCancelling(false);
    }
  }

  return <main className="order-success-page">
    <section className={`success-card order-bill${sampleInvoice ? " order-bill--sample" : ""}`} aria-labelledby="bill-heading">
      <header className="order-bill-heading">
        <div><span className="success-label">{sampleInvoice ? "Sample · Not a payment request" : bill.acceptance === "rejected" ? "Order rejected" : bill.acceptance === "pending" ? "Order received" : status === "cancelled" ? "Order cancelled" : "Order confirmed"}</span><h1 id="bill-heading">{sampleInvoice ? "Servezy Sample Invoice" : "Servezy Order Bill"}</h1></div>
        <span className="order-bill-kind">{bill.counter ? "Counter pickup" : "Takeaway"}</span>
      </header>
      <div className="order-bill-reference"><span>Order reference</span><strong>{bill.reference}</strong></div>
      <p className="order-bill-meta">Placed {dateTime.format(new Date(bill.createdAt))} IST</p>
      <section className="bill-tracking" aria-label="Order status">
        <p role="status" className="bill-current-status">{bill.acceptance === "rejected" ? "Order Rejected" : bill.acceptance === "pending" ? "Awaiting Acceptance" : status === "cancelled" ? "Order Cancelled" : status === "placed" && !bill.acceptance ? "Order Placed" : trackingSteps[activeStep]?.label}</p>
        {bill.acceptance === "pending" && <p>The restaurant will confirm your order before preparation starts.</p>}
        {status !== "cancelled" && bill.acceptance !== "pending" && <ol className="order-tracking">
          {trackingSteps.map((step, index) => {
            const completed = index < activeStep || (index === activeStep && status === "delivered");
            return <li key={step.key} className={completed ? "completed" : undefined}
            aria-current={index === activeStep ? "step" : undefined}>
            <span aria-hidden="true">{completed ? "✓" : index + 1}</span>{step.label}
          </li>;
          })}
        </ol>}
        {eta && <div className="bill-pickup-eta"><span>Estimated pickup</span><strong>{eta} IST</strong></div>}
        {(secondsLeft > 0 || cancelling) && <div className="bill-cancel">
          <p>Cancel within <strong>{secondsLeft}s</strong> before preparation or payment.</p>
          <button type="button" className="pickup-menu-button" disabled={cancelling || secondsLeft === 0} onClick={() => void cancelOrder()}>
            {cancelling ? "Cancelling…" : "Cancel order"}
          </button>
        </div>}
        {cancelError && <p role="alert">{cancelError}</p>}
        {status === "out_for_delivery" && <p>Collect your order at the counter. Show reference <strong>{bill.reference}</strong>.</p>}
        {current?.error && <p role="status">{current.error} <button type="button" className="pickup-menu-button" onClick={() => setRetry((count) => count + 1)}>Retry</button></p>}
        {validToken && <div className="bill-tracking-link">
          {!finished && !current?.error && <button type="button" className="pickup-menu-button" onClick={() => setRetry((value) => value + 1)}>
            Refresh status{updated > 0 && " · Last checked " + new Date(updated).toLocaleTimeString("en-IN")}
          </button>}
          <button type="button" className="pickup-menu-button" onClick={() => void copyTrackingLink()}>Copy Private Tracking Link</button>
          <span role="status">{copied}</span>
        </div>}
      </section>
      <table className="order-bill-lines">
        <thead><tr><th scope="col">Item</th><th scope="col">Qty</th><th scope="col">Amount</th></tr></thead>
        <tbody>{bill.items.map((item, index) => <tr key={index}><td>{item.name}</td><td>{item.quantity}</td>
          <td>{money.format(item.unitPrice * item.quantity)}</td></tr>)}</tbody>
        <tfoot>
          {sampleInvoice ? <>
            <tr><th scope="row" colSpan={2}>Food subtotal</th><td>{money.format(subtotalPaise / 100)}</td></tr>
            <tr><th scope="row" colSpan={2}>GST (5%)</th><td>{money.format(gstPaise / 100)}</td></tr>
            <tr className="bill-actual-total"><th scope="row" colSpan={2}>Total</th><td>{money.format((subtotalPaise + gstPaise) / 100)}</td></tr>
          </> : <tr className="bill-actual-total"><th scope="row" colSpan={2}>{status === "cancelled" ? "Order total" : bill.paidAt ? "Amount paid" : "Payable at counter"}</th><td>{money.format(bill.total)}</td></tr>}
        </tfoot>
      </table>
      {sampleInvoice && <p className="order-bill-meta bill-sample-note">GST is shown for illustration. {status === "cancelled" ? "This order was cancelled." : `${bill.paidAt ? "Amount paid" : "Actual amount payable at counter"}: ${money.format(bill.total)}.`}</p>}
      {!sampleInvoice && bill.acceptance && status !== "cancelled" && <p className="order-bill-meta">{bill.paidAt ? `Paid at counter · ${bill.paymentMethod === "upi" ? "UPI" : "Cash"}` : "Payment pending · Pay at Counter"}</p>}
      {!sampleInvoice && status !== "cancelled" && status !== "delivered" && <div className="order-bill-pickup">
        <strong>{bill.pickupAt ? "Scheduled pickup" : "Collect at the counter"}</strong>
        <p>{bill.pickupAt ? dateTime.format(new Date(bill.pickupAt)) + " IST" : "Collect your order when it’s ready."} Show your order reference{bill.paidAt ? "." : " and pay at the restaurant."}</p>
      </div>}
      <p className="order-bill-meta">Order ID {bill.id}</p>
      <div className="order-bill-actions">
        <button type="button" className="continue-shopping-btn" onClick={() => window.print()}>Print Bill</button>
        <button type="button" className="pickup-menu-button" onClick={() => setSampleInvoice(!sampleInvoice)}>{sampleInvoice ? "Back to Order Bill" : "View Sample Invoice"}</button>
        <Link className="pickup-menu-button" to="/menu"><span aria-hidden="true">←</span> Back to Menu</Link>
      </div>
    </section>
  </main>;
}
