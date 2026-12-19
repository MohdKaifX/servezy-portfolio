import { useEffect, useState } from "react";
import { useBackend } from "./BackendContext";
import { CartContext, cartLineKey, foodWithAddons, type Food, type CartItem } from "./CartContext";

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

  const [previousMenu, setPreviousMenu] = useState<{ dishes: Food[]; menuState: string }>();
  if (previousMenu?.dishes !== dishes || previousMenu.menuState !== menuState) {
    setPreviousMenu({ dishes, menuState });
    if (menuState === "ready") {
      const byId = new Map(dishes.map((dish) => [dish.id, dish]));
      setCartItems((items) => items.map((item) => ({
        ...item,
        food: byId.has(item.food.id) ? foodWithAddons(byId.get(item.food.id)!, item.addonIds ?? []) : { ...item.food, isAvailable: false },
      })));
    }
  }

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

  function customizeItem(key: string | number, addonIds: string[]) {
    const line = cartItems.find(item => cartLineKey(item) === key);
    const latest = line && getLatestFood(line.food.id);
    const ids = [...new Set(addonIds)].sort();
    if (!line || !latest?.isAvailable) return false;
    const food = foodWithAddons(latest, ids);
    if (!food.isAvailable) return false;
    const updated = { food, addonIds: ids, quantity: line.quantity };
    const nextKey = cartLineKey(updated);
    const existing = cartItems.find(item => cartLineKey(item) === nextKey && nextKey !== key);
    if (existing && existing.quantity + line.quantity > 99) return false;
    setCartItems(current => current.flatMap(item => {
      const itemKey = cartLineKey(item);
      if (itemKey === key) return existing ? [] : [updated];
      if (existing && itemKey === nextKey) return [{ ...updated, quantity: item.quantity + line.quantity }];
      return [item];
    }));
    return true;
  }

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
        customizeItem,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}
