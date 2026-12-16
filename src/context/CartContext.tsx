
import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";
import { useBackend } from "./BackendContext";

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
  removeItem: (key: string | number) => void;
  clearCart: () => void;
};

const CartContext = createContext<CartContextType | undefined>(undefined);

function getSavedCart(): CartItem[] {
  try {
    const savedCart = localStorage.getItem("servezy-cart");

    if (!savedCart) return [];

    const parsedCart: unknown = JSON.parse(savedCart);

    if (!Array.isArray(parsedCart)) return [];

    return parsedCart
      .filter(
        (item) =>
          item &&
          typeof item === "object" &&
          item.food &&
          typeof item.food.id === "number" &&
          Number.isInteger(item.quantity) &&
          item.quantity > 0 && item.quantity <= 99
      )
      .map((item): CartItem => ({
        food: item.food, quantity: item.quantity,
        addonIds: Array.isArray(item.addonIds) ? [...new Set<string>(item.addonIds.filter((id: unknown) => typeof id === "string"))].sort() : [],
      }));
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cartItems, setCartItems] = useState<CartItem[]>(getSavedCart);

  const { dishes, menuState } = useBackend();
  const getLatestFood = (id: number) => dishes.find((dish) => dish.id === id);

  useEffect(() => {
    if (menuState !== "ready") return;
    const byId = new Map(dishes.map((dish) => [dish.id, dish]));
    setCartItems((items) => items.map((item) => ({
      ...item,
      food: byId.has(item.food.id) ? foodWithAddons(byId.get(item.food.id)!, item.addonIds ?? []) : { ...item.food, isAvailable: false },
    })));
  }, [dishes, menuState]);

  const totalItems = cartItems.reduce(
    (total, item) => total + item.quantity,
    0
  );

  useEffect(() => {
    localStorage.setItem("servezy-cart", JSON.stringify(cartItems));
  }, [cartItems]);

  const addItemsToCart = (items: CartItem[]) => {
    setCartItems((currentCart) => {
      const next = new Map(currentCart.map((item) => [cartLineKey(item), item]));
      for (const item of items) {
        const { food, quantity } = item;
        if (!food.isAvailable || !Number.isInteger(quantity) || quantity < 1) continue;
        const key = cartLineKey(item);
        const currentQuantity = next.get(key)?.quantity ?? 0;
        next.set(key, { ...item, quantity: Math.min(currentQuantity + quantity, 99) });
      }
      return [...next.values()];
    });
  };

  const addToCart = (food: Food, addonIds: string[] = []) => {
    const latestFood = getLatestFood(food.id);
    const ids = [...new Set(addonIds)].sort();
    if (latestFood?.isAvailable) addItemsToCart([{ food: foodWithAddons(latestFood, ids), quantity: 1, addonIds: ids }]);
  };

  const increaseQuantity = (key: string | number) => {
    setCartItems((currentCart) =>
      currentCart.map((item) =>
        cartLineKey(item) === key && item.food.isAvailable
          ? { ...item, quantity: Math.min(item.quantity + 1, 99) }
          : item
      )
    );
  };

  const decreaseQuantity = (key: string | number) => {
    setCartItems((currentCart) =>
      currentCart
        .map((item) =>
          cartLineKey(item) === key
            ? { ...item, quantity: item.quantity - 1 }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeItem = (key: string | number) => {
    setCartItems((currentCart) =>
      currentCart.filter((item) => cartLineKey(item) !== key)
    );
  };

  const clearCart = () => {
    setCartItems([]);
  };

  return (
    <CartContext.Provider
      value={{
        cartItems,
        totalItems,
        addToCart,
        addItemsToCart,
        increaseQuantity,
        decreaseQuantity,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error("useCart must be used inside CartProvider");
  }

  return context;
}
