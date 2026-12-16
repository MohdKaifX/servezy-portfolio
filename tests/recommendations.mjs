import assert from "node:assert/strict";
import { suggest, total } from "../src/services/recommendations.ts";

const menu = ["Burger", "Fries", "Shake", "Chicken"].map((name, id) => ({
  name, id, price: [149, 99, 129, 40][id], description: "", category: name,
  rating: "4.5", isAvailable: id !== 3,
}));
const picks = (text) => suggest(text, menu).options;
assert.equal(total(picks("300 tak sasta combo")[0]), 22800);
assert.ok(picks("2 dishes under ₹500").every(meal => meal.length === 2));
assert.equal(picks("500 tak jodi").length, 3);
assert.equal(picks("chicken under 200").length, 0);
assert.equal(picks("vegan combo under 400").length, 0);
assert.equal(picks("under 98").length, 0);
assert.equal(picks("pizza").length, 0);
console.log("PASS: budget, availability, dietary guardrails, pair size and Hinglish");
