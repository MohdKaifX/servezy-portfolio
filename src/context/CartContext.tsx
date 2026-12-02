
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
};

export type CartItem = {
  food: Food;
  quantity: number;
};

type CartContextType = {
  cartItems: CartItem[];
  totalItems: number;
  addToCart: (food: Food) => void;
  addItemsToCart: (items: CartItem[]) => void;
  increaseQuantity: (foodId: number) => void;
  decreaseQuantity: (foodId: number) => void;
  removeItem: (foodId: number) => void;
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
      .map((item): CartItem => ({ food: item.food, quantity: item.quantity }));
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
      food: byId.get(item.food.id) ?? { ...item.food, isAvailable: false },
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
      const next = new Map(currentCart.map((item) => [item.food.id, item]));
      for (const { food, quantity } of items) {
        if (!food.isAvailable || !Number.isInteger(quantity) || quantity < 1) continue;
        const currentQuantity = next.get(food.id)?.quantity ?? 0;
        next.set(food.id, { food, quantity: Math.min(currentQuantity + quantity, 99) });
      }
      return [...next.values()];
    });
  };

  const addToCart = (food: Food) => {
    const latestFood = getLatestFood(food.id);
    if (latestFood?.isAvailable) addItemsToCart([{ food: latestFood, quantity: 1 }]);
  };

  const increaseQuantity = (foodId: number) => {
    const latestFood = getLatestFood(foodId);

    if (!latestFood || !latestFood.isAvailable) return;

    setCartItems((currentCart) =>
      currentCart.map((item) =>
        item.food.id === foodId
          ? { food: latestFood, quantity: Math.min(item.quantity + 1, 99) }
          : item
      )
    );
  };

  const decreaseQuantity = (foodId: number) => {
    setCartItems((currentCart) =>
      currentCart
        .map((item) =>
          item.food.id === foodId
            ? { ...item, quantity: item.quantity - 1 }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeItem = (foodId: number) => {
    setCartItems((currentCart) =>
      currentCart.filter((item) => item.food.id !== foodId)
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
