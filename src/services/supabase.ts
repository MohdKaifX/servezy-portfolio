
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error("Supabase URL or Publishable Key is missing. Check your .env file.");
}

const key = supabaseAnonKey as string;
const isLegacyAnon = (() => {
  try {
    return JSON.parse(atob(key.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).role === "anon";
  } catch {
    return false;
  }
})();
if (!key.startsWith("sb_publishable_") && !isLegacyAnon) {
  throw new Error("Servezy requires a Supabase publishable or anon key.");
}

const callback = new URLSearchParams(window.location.hash.slice(1));
let recoveryToken = callback.get("type") === "recovery" && !callback.has("error")
  ? callback.get("access_token")
  : null;
callback.delete("access_token");
callback.delete("refresh_token");

export function consumeRecoveryCallback(accessToken: string | undefined) {
  const matches = Boolean(recoveryToken && recoveryToken === accessToken);
  recoveryToken = null;
  return matches;
}

export const supabase = createClient(supabaseUrl, key);
