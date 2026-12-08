import { createBrowserClient } from "@supabase/ssr";
import { requireSupabaseConfig } from "./env";

/** Supabase client for Client Components (used for direct file uploads). */
export function createClient() {
  const { url, key } = requireSupabaseConfig();
  return createBrowserClient(url, key);
}
