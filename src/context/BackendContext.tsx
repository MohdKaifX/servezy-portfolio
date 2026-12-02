import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import type { Food } from "./CartContext";
import { getProfile, profileChangedEvent, profilePhotoBucket } from "../services/profiles";
import { consumeRecoveryCallback, supabase } from "../services/supabase";

async function loadMenu(): Promise<Food[]> {
  const { data, error } = await supabase.from("dishes")
    .select("id,name,description,price,rating,emoji,image,is_available,categories!inner(name)")
    .order("id").overrideTypes<Array<Omit<Food, "category" | "isAvailable"> & {
      is_available: boolean;
      categories: { name: string };
    }>, { merge: false }>();
  if (error) throw error;
  return data.map(({ categories, is_available, ...dish }) => ({
    ...dish, category: categories.name, isAvailable: is_available,
  }));
}

const BackendContext = createContext<{
  dishes: Food[];
  menuState: "loading" | "ready" | "error";
  refreshMenu: () => Promise<Food[] | null>;
  session: Session | null | undefined;
  staffAccess: "loading" | "allowed" | "denied" | "error";
  profileBadge: { name: string; image: string } | undefined;
  recovering: boolean;
  finishRecovery: () => void;
} | null>(null);

export function BackendProvider({ children }: { children: ReactNode }) {
  const [dishes, setDishes] = useState<Food[]>([]);
  const [menuState, setMenuState] = useState<"loading" | "ready" | "error">("loading");
  const [session, setSession] = useState<Session | null>();
  const [recovering, setRecovering] = useState(false);

  const [staffResult, setStaffResult] = useState<{ userId: string; status: "allowed" | "denied" | "error" }>();
  const userId = session?.user.id;
  const profileUserId = session && !session.user.is_anonymous ? session.user.id : undefined;
  const [profileBadge, setProfileBadge] = useState<{ userId: string; name: string; image: string }>();
  const activeBadge = profileUserId && profileBadge?.userId === profileUserId ? profileBadge : undefined;

  useEffect(() => {
    if (!profileUserId) return;
    let controller: AbortController | undefined;
    const load = async () => {
      controller?.abort();
      const request = new AbortController();
      controller = request;
      try {
        const profile = await getProfile(profileUserId, request.signal);
        if (request.signal.aborted) return;
        const name = profile?.display_name ?? "";
        const path = profile?.avatar_path;
        const signed = path ? await supabase.storage.from(profilePhotoBucket).createSignedUrl(path, 3600) : null;
        if (!request.signal.aborted) setProfileBadge({ userId: profileUserId, name, image: signed?.data?.signedUrl ?? "" });
      } catch { /* The account button remains usable with initials. */ }
    };
    const refresh = () => void load();
    refresh();
    window.addEventListener(profileChangedEvent, refresh);
    const timer = window.setInterval(refresh, 50 * 60_000);
    return () => {
      controller?.abort();
      window.removeEventListener(profileChangedEvent, refresh);
      window.clearInterval(timer);
    };
  }, [profileUserId]);

  const staffAccess = userId && staffResult?.userId === userId ? staffResult.status : userId ? "loading" : "denied";

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    void (async () => {
      const { data, error } = await supabase.rpc("is_servezy_staff").abortSignal(controller.signal);
      if (!controller.signal.aborted) setStaffResult({ userId, status: error ? "error" : data === true ? "allowed" : "denied" });
    })();
    return () => controller.abort();
  }, [userId]);

  async function refreshMenu() {
    try {
      const menu = await loadMenu();
      setDishes(menu);
      setMenuState("ready");
      return menu;
    } catch {
      setMenuState("error");
      return null;
    }
  }

  useEffect(() => {
    void refreshMenu();
    const { data } = supabase.auth.onAuthStateChange((event, currentSession) => {
      setSession(currentSession);
      const resumedRecovery = event === "INITIAL_SESSION" && consumeRecoveryCallback(currentSession?.access_token);
      if (currentSession && (event === "PASSWORD_RECOVERY" || resumedRecovery)) setRecovering(true);
      if (event === "SIGNED_OUT") setRecovering(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return <BackendContext.Provider value={{ dishes, menuState, refreshMenu, session, staffAccess, profileBadge: activeBadge, recovering, finishRecovery: () => setRecovering(false) }}>
    {children}
  </BackendContext.Provider>;
}

export function useBackend() {
  const context = useContext(BackendContext);
  if (!context) throw new Error("useBackend requires BackendProvider");
  return context;
}
