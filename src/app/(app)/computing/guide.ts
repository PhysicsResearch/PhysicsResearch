import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { GuidePage } from "@/lib/types";
import { unwrap } from "@/lib/utils";
import { GUIDE_SECTION, type GuideListItem } from "./guide-utils";

/** Every page of the guide the current user can see (drafts only for admins), without their text. Cached per request. */
export const loadGuidePages = cache(async () => {
  const supabase = await createClient();
  return supabase
    .from("guide_pages")
    .select("id, parent_id, slug, title, sort_order, is_published")
    .eq("section", GUIDE_SECTION)
    .then(unwrap<GuideListItem[]>);
});

/** One page with its text, or null. Cached per request (used by the page and its metadata). */
export const loadGuidePage = cache(async (slug: string) => {
  const supabase = await createClient();
  return supabase
    .from("guide_pages")
    .select("*")
    .eq("section", GUIDE_SECTION)
    .eq("slug", slug)
    .maybeSingle()
    .then(unwrap<GuidePage | null>);
});
