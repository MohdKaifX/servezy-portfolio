import { createContext, useContext } from "react";

export type Food = {
  id: number;
  name: string;
  description: string;
  price: number;
  rating: string;
  emoji: string;
  image: string;
  category: string;
  isAvailable: boolean;
  prep_minutes?: number;
  dietary_label?: "unverified" | "vegetarian" | "non-vegetarian" | "vegan";
  ingredients?: string;
  allergen_notes?: string;
  addons?: { id: string; label: string; price: number }[];
};

export type CartItem = {
  food: Food;
  quantity: number;
  addonIds?: string[];
};

export function cartLineKey(item: CartItem) {
  return item.addonIds?.length ? `${item.food.id}:${item.addonIds.join(",")}` : item.food.id;
}

export function foodWithAddons(food: Food, ids: string[]) {
  if (!ids.length) return food;
  const selected = (food.addons ?? []).filter((addon) => ids.includes(addon.id));
  return {
    ...food,
    name: `${food.name} (${selected.map((addon) => addon.label).join(", ")})`,
    price: food.price + selected.reduce((sum, addon) => sum + addon.price, 0),
    isAvailable: food.isAvailable && selected.length === ids.length,
  };
}

type CartContextType = {
  cartItems: CartItem[];
  totalItems: number;
  addToCart: (food: Food, addonIds?: string[]) => void;
  addItemsToCart: (items: CartItem[]) => void;
  increaseQuantity: (key: string | number) => void;
  decreaseQuantity: (key: string | number) => void;
  customizeItem: (key: string | number, ids: string[]) => boolean;
  removeItem: (key: string | number) => void;
  clearCart: () => void;
};

export const CartContext = createContext<CartContextType | undefined>(undefined);

export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error("useCart must be used inside CartProvider");
  }

  return context;
}
