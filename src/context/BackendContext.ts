import { createContext, useContext } from "react";
import type { Session } from "@supabase/supabase-js";
import type { Food } from "./CartContext";

export const BackendContext = createContext<{
  dishes: Food[];
  menuState: "loading" | "ready" | "error";
  refreshMenu: () => Promise<Food[] | null>;
  session: Session | null | undefined;
  staffAccess: "loading" | "allowed" | "denied" | "error";
  profileBadge: { name: string; image: string } | undefined;
  recovering: boolean;
  finishRecovery: () => void;
} | null>(null);

export function useBackend() {
  const context = useContext(BackendContext);
  if (!context) throw new Error("useBackend requires BackendProvider");
  return context;
}
