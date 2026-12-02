import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useBackend } from "./BackendContext";
import "../pages/TableOrder.css";

const storageKey = "servezy-counter-pickup";
const CounterOrderContext = createContext({ counter: false, leaveCounter: () => {} });

export function useCounterOrder() { return useContext(CounterOrderContext); }

export function CounterOrderProvider({ children }: { children: ReactNode }) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { session } = useBackend();
  const params = new URLSearchParams(search);
  const scanned = pathname === "/menu" && (params.get("counter") === "1" || params.has("table"));
  const [saved, setSaved] = useState(() => {
    try { return sessionStorage.getItem(storageKey) === "1"; } catch { return false; }
  });
  const counter = scanned || saved;
  const orderingPage = /^\/(menu|food\/[^/]+|cart|checkout)$/.test(pathname);

  useEffect(() => {
    if (scanned) {
      setSaved(true);
      try { sessionStorage.setItem(storageKey, "1"); } catch { /* In-memory navigation still works. */ }
    }
    if (!counter || !orderingPage || session === undefined) return;
    if (!session || session.user.is_anonymous) navigate("/login?next=counter", { replace: true });
    else if (scanned) navigate("/menu", { replace: true });
  }, [counter, navigate, orderingPage, scanned, session]);

  function leaveCounter() {
    setSaved(false);
    try { sessionStorage.removeItem(storageKey); } catch { /* Storage may be disabled. */ }
  }

  if (counter && orderingPage && (!session || session.user.is_anonymous)) {
    return <main className="login-page"><p role="status">Opening counter sign-in…</p></main>;
  }

  return <CounterOrderContext.Provider value={{ counter, leaveCounter }}>
    {counter && orderingPage &&
      <aside className="table-order-banner">
        <div className="table-order-inner">
          <span className="table-order-message"><span className="table-order-dot" aria-hidden="true" />Counter pickup</span>
          <div className="table-order-actions"><button type="button" onClick={leaveCounter}>Switch to Takeaway</button></div>
        </div>
      </aside>}
    {children}
  </CounterOrderContext.Provider>;
}
