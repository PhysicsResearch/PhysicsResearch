import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { GuidePage } from "@/lib/types";
import { unwrap } from "@/lib/utils";
import type { GuideListItem, GuideSection } from "./utils";

/** Every page of a guide the current user can see (drafts only for admins), without their text. Cached per request. */
export const loadGuidePages = cache(async (section: GuideSection) => {
  const supabase = await createClient();
  return supabase
    .from("guide_pages")
    .select("id, parent_id, slug, title, sort_order, is_published")
    .eq("section", section)
    .then(unwrap<GuideListItem[]>);
});

/** One page with its text, or null. Cached per request (used by the page and its metadata). */
export const loadGuidePage = cache(async (section: GuideSection, slug: string) => {
  const supabase = await createClient();
  return supabase
    .from("guide_pages")
    .select("*")
    .eq("section", section)
    .eq("slug", slug)
    .maybeSingle()
    .then(unwrap<GuidePage | null>);
});
