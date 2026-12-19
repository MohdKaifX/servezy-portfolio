import type { Food } from "../context/CartContext";

export const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2, minimumFractionDigits: 0 });
const paise = (dish: Food) => Math.round(dish.price * 100);
const meat = /\b(chicken|mutton|fish|egg|eggs|beef|pork|prawn|prawns|seafood|meat|lamb|non[- ]?veg)\b/i;
const vegetarian = /\b(veg|vegetarian|paneer|aloo)\b/i;
const details = (dish: Food) => `${dish.name} ${dish.category} ${dish.description}`;
export const examples = [
  { label: "Build a meal", budget: "₹300", request: "Find a combo under ₹300" },
  { label: "Pizza picks", budget: "₹350", request: "Find pizza under ₹350" },
  { label: "Quick bites", budget: "₹150", request: "Find dishes under ₹150" },
];

export function suggest(request: string, dishes: Food[]) {
  const amount = request.match(/\b(\d+)\s*(?:tak|ke andar|se kam|ka budget|rupay|rs tak)\b/i)
    ?? request.match(/(?:₹\s*|\b(?:rs\.?|inr)\s*)(\d[\d,]*(?:\.\d{1,2})?)(?![\d,]|\.\d)/i)
    ?? request.match(/\b(\d[\d,]*(?:\.\d{1,2})?)\s*(?:rupees?|rupaye|rs\.?|ke\s+(?:andar|liye|neeche|aas\s*paas)|mein|me)\b/i)
    ?? request.match(/\b(?:under|within|budget(?:\s+of)?|up to|for|below|less than|maximum|max)\s+(\d[\d,]*(?:\.\d{1,2})?)\b/i)
    ?? request.match(/^\s*(\d[\d,]*(?:\.\d{1,2})?)\s*$/);
  const budget = amount ? Math.round(Number(amount[1].replaceAll(",", "")) * 100) : null;
  const text = request.toLowerCase().replace(/\bsast[aei]\b/g, "cheapest")
    .replace(/\b(teekha|tikha|teekhi)\b/g, "spicy").replace(/\b(khana|jodi)\b/g, "combo");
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
  const pairOnly = /\b(two dishes|do dishes|2 dishes|jodi)\b/i.test(request);
  const combo = /\b(combos?|meals?|two dishes|do dishes|2 dishes)\b/.test(text);
  const available = dishes.filter((dish) => dish.isAvailable && paise(dish) > 0 && paise(dish) <= budget
    && (!wantsVeg || (dish.dietary_label === "vegetarian" || dish.dietary_label === "vegan" || ((!dish.dietary_label || dish.dietary_label === "unverified") && vegetarian.test(details(dish)) && !meat.test(details(dish))))));
  const candidates = combo ? buildMeals(available, budget, pairOnly) : available.map((dish) => [dish]);
  const options = candidates.filter((option) =>
    (!preference || option.some((dish) => details(dish).toLowerCase().includes(preference)))
    && (!wantsMeat || option.some((dish) => dish.dietary_label === "non-vegetarian" || ((!dish.dietary_label || dish.dietary_label === "unverified") && meat.test(details(dish))))));
  const cheapest = /\b(cheapest|lowest price|sabse kam)\b/.test(text);
  options.sort((a, b) => cheapest ? total(a) - total(b) : mealScore(b) - mealScore(a) || total(a) - total(b));
  const formatted = rupees.format(budget / 100);
  return {
    options: combo && !cheapest ? variedMeals(options) : options,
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

function buildMeals(dishes: Food[], budget: number, pairOnly: boolean) {
  const sorted = [...dishes].sort((a, b) => paise(a) - paise(b));
  const options: Food[][] = [];

  for (const [first, dish] of sorted.entries()) {
    for (let second = first + 1; second < sorted.length; second += 1) {
      const pair = [dish, sorted[second]];
      const pairPrice = total(pair);
      if (pairPrice > budget) break;
      options.push(mainFirst(pair));
      if (pairOnly) continue;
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

export function total(option: Food[]) {
  return option.reduce((sum, dish) => sum + paise(dish), 0);
}
