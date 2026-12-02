import { supabase } from "./supabase";

export const profilePhotoBucket = "profile-photos";
export const profileChangedEvent = "servezy:profile-changed";

export type Profile = {
  display_name: string;
  delivery_phone: string | null;
  delivery_address: string | null;
  avatar_path: string | null;
};

export async function getProfile(userId: string, signal: AbortSignal) {
  const { data, error } = await supabase.from("profiles").select("display_name,delivery_phone,delivery_address,avatar_path")
    .eq("id", userId).abortSignal(signal).maybeSingle().overrideTypes<Profile, { merge: false }>();
  if (error) throw error;
  return data;
}
