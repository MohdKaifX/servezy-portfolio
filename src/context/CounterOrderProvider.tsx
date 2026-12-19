import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "../pages/TableOrder.css";

import { CounterOrderContext } from "./TableOrderContext";

const storageKey = "servezy-counter-pickup";
export function CounterOrderProvider({ children }: { children: ReactNode }) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(search);
  const scanned = pathname === "/menu" && (params.get("counter") === "1" || params.has("table"));
  const [saved, setSaved] = useState(() => {
    try { return sessionStorage.getItem(storageKey) === "1"; } catch { return false; }
  });
  const counter = scanned || saved;
  const orderingPage = /^\/(menu|food\/[^/]+|cart|checkout)$/.test(pathname);

  const [previousScan, setPreviousScan] = useState(false);
  if (scanned !== previousScan) {
    setPreviousScan(scanned);
    if (scanned) setSaved(true);
  }

  useEffect(() => {
    if (scanned) {
      try { sessionStorage.setItem(storageKey, "1"); } catch { /* In-memory navigation still works. */ }
    }
  }, [scanned]);

  function leaveCounter() {
    setSaved(false);
    try { sessionStorage.removeItem(storageKey); } catch { /* Storage may be disabled. */ }
    if (scanned) navigate("/menu", { replace: true });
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
