import { useId, useMemo, useState } from "react";
import { useBackend } from "../../context/BackendContext";
import { useCart } from "../../context/CartContext";
import { examples, rupees, suggest, total } from "../../services/recommendations";
import "./MenuAssistant.css";

export default function MenuAssistant() {
  const { dishes, menuState } = useBackend();
  const { addItemsToCart, cartItems } = useCart();
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [showTip, setShowTip] = useState(true);
  const [draft, setDraft] = useState("");
  const [request, setRequest] = useState("");
  const [choice, setChoice] = useState(0);
  const [added, setAdded] = useState<string | null>(null);
  const result = useMemo(() => request && menuState === "ready" ? suggest(request, dishes) : null,
    [request, menuState, dishes]);
  const index = Math.min(choice, Math.max(0, (result?.options.length ?? 0) - 1));
  const option = result?.options[index];
  const optionKey = option?.map((dish) => dish.id).join("-");
  const atLimit = option?.some((dish) => cartItems.some((item) => item.food.id === dish.id && !item.addonIds?.length && item.quantity >= 99));

  function ask(value: string) {
    setDraft("");
    setRequest(value.trim());
    setChoice(0);
    setAdded(null);
  }

  return <section className={`menu-assistant${cartItems.length ? " menu-assistant--with-cart" : ""}`} aria-label="Menu Concierge" onKeyDown={(event) => {
    if (open && event.key === "Escape") {
      setOpen(false);
      event.currentTarget.querySelector<HTMLButtonElement>(".menu-assistant-launcher")?.focus();
      event.stopPropagation();
    }
  }}>
    {!open && showTip && <div className="menu-assistant-tip">
      <p id={`${panelId}-tip`}>Need a recommendation? I can build a meal around your budget.</p>
      <button type="button" className="menu-assistant-dismiss" aria-label="Dismiss recommendation tip" onClick={(event) => {
        event.currentTarget.closest(".menu-assistant")?.querySelector<HTMLButtonElement>(".menu-assistant-launcher")?.focus();
        setShowTip(false);
      }}>×</button>
    </div>}
    <button className="menu-assistant-launcher" type="button" aria-label={open ? "Close Menu Concierge" : "Open Menu Concierge"}
      aria-expanded={open} aria-controls={panelId} aria-describedby={!open && showTip ? `${panelId}-tip` : undefined}
      onClick={() => { setOpen(!open); setShowTip(false); }}>
      {open ? <span className="menu-assistant-close" aria-hidden="true">×</span> :
        <span className="menu-assistant-robot" aria-hidden="true"><span /></span>}
    </button>
    <div id={panelId} className="menu-assistant-panel" hidden={!open}>
    <header className="menu-assistant-header">
      <span className="menu-assistant-robot" aria-hidden="true"><span /></span>
      <div>
        <h2 id="menu-assistant-heading">Menu Concierge</h2>
      </div>
    </header>
    <div className="menu-assistant-body">
    {!result && menuState === "ready" && <div className="menu-assistant-welcome">
      <h3>What sounds good?</h3>
      <div className="menu-assistant-examples">
      {examples.map(({ label, budget, request }) => <button type="button" key={label} onClick={() => ask(request)}>
        <span>{label}</span><span className="menu-assistant-example-budget">Up to {budget}</span><span aria-hidden="true">›</span>
      </button>)}
      </div>
    </div>}
    {result && <div className="menu-assistant-results">
      <div className="menu-assistant-result-heading">
        <p role="status">{result.message}</p>
        <button type="button" onClick={() => ask("")}>Start over</button>
      </div>
      {option && <article key={optionKey}>
          <h3>{index === 0 ? (option.length > 1 ? "Recommended combo" : "Recommended dish") : "Alternative pick"}</h3>
          <ul className="menu-assistant-dishes">{option.map((dish) => <li key={dish.id}>
            <span className="menu-assistant-photo" aria-hidden="true">
              {dish.image && <img src={dish.image} alt="" loading="lazy" onError={(event) => { event.currentTarget.hidden = true; }} />}
            </span>
            <span className="menu-assistant-dish-name">{dish.name}</span>
            <strong>{rupees.format(dish.price)}</strong>
          </li>)}</ul>
          <footer>
            <div className="menu-assistant-total"><span>Total</span><strong>{rupees.format(total(option) / 100)}</strong></div>
            <button type="button" disabled={atLimit || added === optionKey} onClick={() => {
              addItemsToCart(option.map((food) => ({ food, quantity: 1 })));
              setAdded(optionKey ?? null);
            }}>{added === optionKey ? "Added to cart" : atLimit ? "Cart limit reached" : "Add to cart"}</button>
          </footer>
        </article>}
      {result.options.length > 1 && <button className="menu-assistant-next" type="button"
        onClick={() => setChoice((index + 1) % result.options.length)}>
        Next pick <span aria-hidden="true">→</span>
      </button>}
    </div>}
    {menuState === "loading" && <p role="status">Loading the menu…</p>}
    {menuState === "error" && <p role="alert">The menu could not load. Refresh the page to try again.</p>}
    </div>
    <form onSubmit={(event) => { event.preventDefault(); ask(draft); }}>
      <label htmlFor="menu-assistant-request">Tell us your budget</label>
      <div className="menu-assistant-input">
        <input id="menu-assistant-request" value={draft} maxLength={160} onChange={(event) => setDraft(event.target.value)} placeholder="e.g. Build a meal under ₹300" required />
        <button type="submit" disabled={menuState !== "ready" || !draft.trim()}>Find</button>
      </div>
    </form>
    </div>
  </section>;
}
