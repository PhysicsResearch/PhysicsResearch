import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "./supabase/server";
import { isSupabaseConfigured } from "./supabase/env";
import type { Profile } from "./types";

/** The signed-in user's profile, or null. Cached for the current request. */
export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  // Always render per request: the answer depends on the visitor.
  await connection();
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, created_at, left_at")
    .eq("id", userId)
    .maybeSingle();
  // Fail loudly: returning null here would send a signed-in user back to the
  // login page over and over without saying why.
  if (error) throw new Error(`Could not load your profile: ${error.message}`);
  if (!profile) {
    // An admin deleted this account (or rejected the request to join), but the
    // browser still holds a valid sign-in token: treat the visitor as signed out.
    const { data: user, error: userError } = await supabase.auth.getUser();
    if (userError || !user.user) return null;
    throw new Error(
      "You are signed in, but this account has no profile. Make sure every file in supabase/migrations was run in the Supabase SQL Editor.",
    );
  }
  return profile as Profile;
});

/** Any signed-in user, including those waiting for approval. */
export async function requireUser() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  return profile;
}

/** Approved and still active (not set inactive after leaving the group). */
export function hasAccess(profile: Pick<Profile, "role" | "left_at">) {
  return profile.role !== "pending" && !profile.left_at;
}

/** An approved, active lab member (or admin). */
export async function requireMember() {
  const profile = await requireUser();
  if (!hasAccess(profile)) redirect("/pending");
  return profile;
}

export async function requireAdmin() {
  const profile = await requireMember();
  if (profile.role !== "admin") redirect("/realizelab");
  return profile;
}

export function displayName(profile: Pick<Profile, "full_name" | "email"> | null | undefined) {
  if (!profile) return "Unknown user";
  return profile.full_name || profile.email;
}
