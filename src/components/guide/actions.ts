"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { checkbox, errorMessage, FormError, type FormState, numberOrNull, requiredText, text } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/utils";
import { type GuideSection, guideHref, guideSites, HOME_SLUG, isGuideSection, SLUG_PATTERN, slugify } from "./utils";

function pageValues(formData: FormData, { isHome }: { isHome: boolean }) {
  const title = requiredText(formData, "title", "Title");
  // The start page keeps its address and stays at the top level.
  const slug = isHome ? HOME_SLUG : (text(formData, "slug") ?? slugify(title)).toLowerCase();
  if (!SLUG_PATTERN.test(slug) || slug === "new") {
    throw new FormError("Web address: use lowercase letters, digits and dashes only, e.g. “gpu-ai”.");
  }
  const parentId = isHome ? null : text(formData, "parent_id");
  if (parentId !== null && !isUuid(parentId)) throw new FormError("Choose a valid page to put this page in.");
  const sortOrder = numberOrNull(formData, "sort_order", "Order") ?? 0;
  if (!Number.isInteger(sortOrder)) throw new FormError("Order must be a whole number.");
  return {
    title,
    slug,
    parent_id: parentId,
    sort_order: sortOrder,
    is_published: checkbox(formData, "is_published"),
    content: text(formData, "content") ?? "",
  };
}

function saveError(error: { code?: string; message: string }, slug: string) {
  if (error.code === "23505") return `Another page already uses the web address “${slug}”. Choose a different one.`;
  return error.message; // includes the database's own messages, e.g. "A page cannot be placed inside itself."
}

function checkSection(section: GuideSection) {
  if (!isGuideSection(section)) throw new Error("Unknown guide.");
}

function refresh(section: GuideSection) {
  revalidatePath(guideSites[section].basePath, "layout");
}

export async function createGuidePage(section: GuideSection, _prev: FormState, formData: FormData): Promise<FormState> {
  const me = await requireAdmin();
  checkSection(section);
  let values;
  try {
    values = pageValues(formData, { isHome: false });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("guide_pages").insert({ ...values, section, updated_by: me.id });
  if (error) return { error: saveError(error, values.slug) };
  refresh(section);
  redirect(guideHref(section, values.slug));
}

export async function updateGuidePage(section: GuideSection, pageId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const me = await requireAdmin();
  checkSection(section);
  const supabase = await createClient();
  const { data: current } = await supabase.from("guide_pages").select("slug").eq("id", pageId).eq("section", section).maybeSingle();
  if (!current) return { error: "This page no longer exists." };
  let values;
  try {
    values = pageValues(formData, { isHome: current.slug === HOME_SLUG });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  const { error } = await supabase
    .from("guide_pages")
    .update({ ...values, updated_by: me.id })
    .eq("id", pageId)
    .eq("section", section);
  if (error) return { error: saveError(error, values.slug) };
  refresh(section);
  redirect(guideHref(section, values.slug));
}

export async function deleteGuidePage(section: GuideSection, pageId: string) {
  await requireAdmin();
  checkSection(section);
  const supabase = await createClient();
  const { data: current } = await supabase.from("guide_pages").select("slug").eq("id", pageId).eq("section", section).maybeSingle();
  if (current?.slug === HOME_SLUG) throw new Error("The start page of a guide cannot be deleted; edit it instead.");
  const { error } = await supabase.from("guide_pages").delete().eq("id", pageId).eq("section", section);
  if (error) throw new Error(error.code === "23503" ? "Move or delete its sub-pages first." : error.message);
  refresh(section);
  redirect(guideSites[section].basePath);
}
