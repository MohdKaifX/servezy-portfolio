import { useId, useState } from "react";
import { useBackend } from "../../context/BackendContext";
import { useCart } from "../../context/CartContext";
import type { Food } from "../../context/CartContext";
import "./MenuAssistant.css";

const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2, minimumFractionDigits: 0 });
const paise = (dish: Food) => Math.round(dish.price * 100);
const meat = /\b(chicken|mutton|fish|egg|eggs|beef|pork|prawn|prawns|seafood|meat|lamb|non[- ]?veg)\b/i;
const vegetarian = /\b(veg|vegetarian|paneer|aloo)\b/i;
const details = (dish: Food) => `${dish.name} ${dish.category} ${dish.description}`;
const examples = [
  { label: "Build a meal", budget: "₹300", request: "Find a combo under ₹300" },
  { label: "Pizza picks", budget: "₹350", request: "Find pizza under ₹350" },
  { label: "Quick bites", budget: "₹150", request: "Find dishes under ₹150" },
];

function suggest(request: string, dishes: Food[]) {
  const amount = request.match(/(?:₹\s*|\b(?:rs\.?|inr)\s*)(\d[\d,]*(?:\.\d{1,2})?)(?![\d,]|\.\d)/i)
    ?? request.match(/\b(\d[\d,]*(?:\.\d{1,2})?)\s*(?:rupees?|rupaye|rs\.?|ke\s+(?:andar|liye|neeche|aas\s*paas)|mein|me)\b/i)
    ?? request.match(/\b(?:under|within|budget(?:\s+of)?|up to|for|below|less than|maximum|max)\s+(\d[\d,]*(?:\.\d{1,2})?)\b/i)
    ?? request.match(/^\s*(\d[\d,]*(?:\.\d{1,2})?)\s*$/);
  const budget = amount ? Math.round(Number(amount[1].replaceAll(",", "")) * 100) : null;
  const text = request.toLowerCase();
  if (/\b(allerg\w*|gluten|celiac|halal|jain|vegan|eggless|nut[- ]?free)\b/.test(text)) {
    return { message: "Please confirm dietary requirements with restaurant staff.", options: [] };
  }
  if (/\b(?:no|without|avoid)\b|\b(?:bina|mat)\b/.test(text)) {
    return { message: "Please confirm ingredient exclusions with restaurant staff.", options: [] };
  }
  if (budget === null || !Number.isSafeInteger(budget) || budget <= 0) {
    return { message: "Include a budget in rupees to see recommendations.", options: [] };
  }
  const wantsMeat = meat.test(text);
  const wantsVeg = !wantsMeat && vegetarian.test(text);
  const preference = text.match(/\b(pizza|burger|biryani|pasta|fries|paneer|momos|noodles|spicy|sandwich|chicken)\b/)?.[0];
  const combo = /\b(combos?|meals?|two dishes|do dishes|2 dishes)\b/.test(text);
  const available = dishes.filter((dish) => dish.isAvailable && paise(dish) > 0 && paise(dish) <= budget
    && (!wantsVeg || (vegetarian.test(details(dish)) && !meat.test(details(dish)))));
  const candidates = combo ? buildMeals(available, budget) : available.map((dish) => [dish]);
  const options = candidates.filter((option) =>
    (!preference || option.some((dish) => details(dish).toLowerCase().includes(preference)))
    && (!wantsMeat || option.some((dish) => meat.test(details(dish)))));
  options.sort((a, b) => mealScore(b) - mealScore(a) || total(a) - total(b));
  const formatted = rupees.format(budget / 100);
  return {
    options: combo ? variedMeals(options) : options,
    message: options.length
      ? `Budget · ${formatted}`
      : `No matches within ${formatted}. Try a different preference or budget.`,
  };
}

function course(dish: Food) {
  if (/drink|beverage/i.test(dish.category)) return "drink";
  if (/dessert/i.test(dish.category)) return "dessert";
  if (/side|starter|snack/i.test(dish.category) || /\bfries\b/i.test(dish.name)) return "side";
  return "main";
}

function buildMeals(dishes: Food[], budget: number) {
  const sorted = [...dishes].sort((a, b) => paise(a) - paise(b));
  const options: Food[][] = [];

  for (const [first, dish] of sorted.entries()) {
    for (let second = first + 1; second < sorted.length; second += 1) {
      const pair = [dish, sorted[second]];
      const pairPrice = total(pair);
      if (pairPrice > budget) break;
      options.push(mainFirst(pair));
      for (let third = second + 1; third < sorted.length; third += 1) {
        if (pairPrice + paise(sorted[third]) > budget) break;
        options.push(mainFirst([...pair, sorted[third]]));
      }
    }
  }
  return options;
}

function mainFirst(meal: Food[]) {
  return meal.sort((a, b) => Number(course(b) === "main") - Number(course(a) === "main"));
}

function variedMeals(ranked: Food[][]) {
  const selected: Food[][] = [];
  const categories = new Set<string>();
  const styles = new Set<string>();
  const dishes = new Set<number>();
  const style = (meal: Food[]) => meal.slice(1).map(course).sort().join("+");

  while (ranked.length && selected.length < 5) {
    let next = 0;
    let highest = -1;
    ranked.forEach((meal, index) => {
      const variety = Number(!categories.has(meal[0].category)) * 4
        + Number(!styles.has(style(meal))) * 2
        + meal.filter((dish) => !dishes.has(dish.id)).length;
      if (variety > highest) {
        next = index;
        highest = variety;
      }
    });
    const [meal] = ranked.splice(next, 1);
    selected.push(meal);
    categories.add(meal[0].category);
    styles.add(style(meal));
    meal.forEach((dish) => dishes.add(dish.id));
  }
  return [...selected, ...ranked];
}

function mealScore(option: Food[]) {
  const rating = option.reduce((sum, dish) => sum + (Number(dish.rating) || 0), 0) / option.length;
  if (option.length < 2) return rating;
  const courses = new Set(option.map(course));
  return rating + (courses.has("main") ? 2 + courses.size : courses.size);
}

function total(option: Food[]) {
  return option.reduce((sum, dish) => sum + paise(dish), 0);
}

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
  const result = request && menuState === "ready" ? suggest(request, dishes) : null;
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
        <input id="menu-assistant-request" value={draft} maxLength={160} onChange={(event) => setDraft(event.target.value)} placeholder="e.g. Build a combo under ₹350" required />
        <button type="submit" disabled={menuState !== "ready" || !draft.trim()}>Find</button>
      </div>
    </form>
    </div>
  </section>;
}
