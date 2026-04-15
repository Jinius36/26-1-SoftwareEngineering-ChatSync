import { createClient } from "@/lib/supabase/server";
import type { UserProfile } from "./schema";

export async function getSession() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;
  return user;
}

export async function getProfile(userId: string): Promise<UserProfile | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("user_profiles")
    .select("*")
    .eq("id", userId)
    .single();

  if (error || !data) return null;
  return data as UserProfile;
}

export async function getMyProfile(): Promise<UserProfile | null> {
  const user = await getSession();
  if (!user) return null;
  return getProfile(user.id);
}
