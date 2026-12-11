"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { checkbox, errorMessage, FormError, type FormState, numberOrNull, requiredText, text } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/utils";
import { GUIDE_MEDIA_BUCKET, guideFileFolder, listGuideFiles, removeMediaRef } from "./files";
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
  // Its images and videos go too. The page is already gone, so a failure here only leaves files behind.
  try {
    const files = await listGuideFiles(supabase.storage, pageId);
    if (files.length > 0) await supabase.storage.from(GUIDE_MEDIA_BUCKET).remove(files.map((f) => f.path));
  } catch {}
  refresh(section);
  redirect(guideSites[section].basePath);
}

/** Deletes an image or video uploaded to a page, and takes it out of the page's saved text. */
export async function deleteGuideFile(section: GuideSection, pageId: string, path: string): Promise<{ error?: string }> {
  const me = await requireAdmin();
  checkSection(section);
  if (!isUuid(pageId) || !path.startsWith(`${guideFileFolder(pageId)}/`) || path.split("/").includes("..")) {
    return { error: "This file does not belong to this page." };
  }
  const supabase = await createClient();
  const { data: page } = await supabase.from("guide_pages").select("content").eq("id", pageId).eq("section", section).maybeSingle();
  if (!page) return { error: "This page no longer exists." };

  const { error } = await supabase.storage.from(GUIDE_MEDIA_BUCKET).remove([path]);
  if (error) return { error: error.message };

  const content = removeMediaRef(page.content, path);
  if (content !== page.content) {
    const { error: saveError } = await supabase
      .from("guide_pages")
      .update({ content, updated_by: me.id })
      .eq("id", pageId)
      .eq("section", section);
    if (saveError) return { error: `The file was deleted, but the page text could not be updated: ${saveError.message}` };
  }
  refresh(section);
  return {};
}
