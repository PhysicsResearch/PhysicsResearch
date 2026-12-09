"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { type TrainingSection, trainingSections } from "@/lib/config";
import { checkbox, errorMessage, FormError, type FormState, numberOrNull, requiredText, text, urlOrNull } from "@/lib/forms";
import { MEDIA_BUCKET } from "@/lib/media";
import { mediaRefPath } from "@/lib/media-ref";
import { createClient } from "@/lib/supabase/server";
import { sortParts } from "@/lib/training";
import { isUuid } from "@/lib/utils";

const MANAGE = "/training/manage";

/** The section a training is listed under (RealizeLab or Computing & Data). */
function sectionField(formData: FormData): TrainingSection {
  const section = trainingSections.find((s) => s.value === formData.get("section"));
  if (!section) throw new FormError("Choose where the training belongs.");
  return section.value;
}

function refresh() {
  revalidatePath("/", "layout");
}

// --- modules -----------------------------------------------------------------

export async function createModule(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  let title, section;
  try {
    title = requiredText(formData, "title", "Title");
    section = sectionField(formData);
  } catch (error) {
    return { error: errorMessage(error) };
  }
  const supabase = await createClient();
  const { data: last } = await supabase.from("training_modules").select("sort_order").order("sort_order", { ascending: false }).limit(1);
  const { data, error } = await supabase
    .from("training_modules")
    .insert({ title, section, sort_order: (last?.[0]?.sort_order ?? 0) + 1 })
    .select("id")
    .single();
  if (error) return { error: error.message };
  refresh();
  redirect(`${MANAGE}/${data.id}`);
}

export async function updateModule(moduleId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const supabase = await createClient();
  let values;
  try {
    const passScore = numberOrNull(formData, "pass_score", "Pass mark") ?? 100;
    const validMonths = numberOrNull(formData, "valid_months", "Renewal period");
    if (!Number.isInteger(passScore) || passScore < 0 || passScore > 100) throw new FormError("Pass mark must be a whole number from 0 to 100.");
    if (validMonths !== null && (!Number.isInteger(validMonths) || validMonths < 1)) throw new FormError("Renewal period must be a whole number of months.");
    values = {
      title: requiredText(formData, "title", "Title"),
      section: sectionField(formData),
      description: text(formData, "description") ?? "",
      pass_score: passScore,
      valid_months: validMonths,
      sort_order: numberOrNull(formData, "sort_order", "Order") ?? 0,
      is_published: checkbox(formData, "is_published"),
    };
  } catch (error) {
    return { error: errorMessage(error) };
  }

  if (values.is_published) {
    const problem = await findPublishingProblem(supabase, moduleId);
    if (problem) return { error: `Cannot publish yet: ${problem}` };
  }

  const { error } = await supabase.from("training_modules").update(values).eq("id", moduleId);
  if (error) return { error: error.message };
  refresh();
  return { success: values.is_published ? "Saved. The training is published." : "Saved. The training is a draft (only admins can see it)." };
}

async function findPublishingProblem(supabase: Awaited<ReturnType<typeof createClient>>, moduleId: string) {
  const { data: parts } = await supabase
    .from("training_parts")
    .select("title, quiz_questions(prompt, options, quiz_answer_keys(correct))")
    .eq("module_id", moduleId);
  if (!parts?.length) return "add at least one part.";
  for (const part of parts) {
    for (const q of part.quiz_questions ?? []) {
      const key = Array.isArray(q.quiz_answer_keys) ? q.quiz_answer_keys[0] : q.quiz_answer_keys;
      if (!key || !Array.isArray(key.correct) || key.correct.length === 0) {
        return `the question “${q.prompt.slice(0, 60)}” in “${part.title}” has no correct answer.`;
      }
    }
  }
  return null;
}

export async function deleteModule(moduleId: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("training_modules").delete().eq("id", moduleId);
  if (error) throw new Error(error.message);
  refresh();
  redirect(MANAGE);
}

// --- parts -------------------------------------------------------------------

export async function createPart(moduleId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  let title;
  try {
    title = requiredText(formData, "title", "Title");
  } catch (error) {
    return { error: errorMessage(error) };
  }
  const supabase = await createClient();
  const { data: last } = await supabase
    .from("training_parts")
    .select("sort_order")
    .eq("module_id", moduleId)
    .order("sort_order", { ascending: false })
    .limit(1);
  const { data, error } = await supabase
    .from("training_parts")
    .insert({ module_id: moduleId, title, sort_order: (last?.[0]?.sort_order ?? 0) + 1 })
    .select("id")
    .single();
  if (error) return { error: error.message };
  refresh();
  redirect(`${MANAGE}/${moduleId}/${data.id}`);
}

/** A part's video: a web link, or `media:<path>` for a video file uploaded to the training-media bucket. */
function videoField(formData: FormData) {
  const value = text(formData, "video_url");
  if (value?.startsWith("media:")) {
    if (!mediaRefPath(value)) throw new FormError("The uploaded video reference is not valid; upload the video again.");
    return value.trim();
  }
  return urlOrNull(formData, "video_url", "Video link");
}

export async function updatePart(partId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  let values;
  try {
    values = {
      title: requiredText(formData, "title", "Title"),
      content: text(formData, "content") ?? "",
      video_url: videoField(formData),
    };
  } catch (error) {
    return { error: errorMessage(error) };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("training_parts").update(values).eq("id", partId);
  if (error) return { error: error.message };
  refresh();
  return { success: "Part saved." };
}

export async function deletePart(moduleId: string, partId: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("training_parts").delete().eq("id", partId);
  if (error) throw new Error(error.message);
  refresh();
  redirect(`${MANAGE}/${moduleId}`);
}

/** Moves a part one place up or down and renumbers the whole list. */
export async function movePart(moduleId: string, partId: string, direction: "up" | "down") {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase.from("training_parts").select("id, sort_order, created_at").eq("module_id", moduleId);
  const ordered = sortParts(data ?? []);
  await reorder(ordered, partId, direction, (id, sort_order) => supabase.from("training_parts").update({ sort_order }).eq("id", id));
  refresh();
}

// --- questions ---------------------------------------------------------------

type QuestionPayload = {
  prompt: string;
  kind: "single" | "multiple";
  options: string[];
  correct: number[];
  explanation: string;
  image_path: string | null;
};

function parseQuestion(formData: FormData): QuestionPayload {
  const raw = text(formData, "payload");
  if (!raw) throw new FormError("Nothing to save.");
  const data = JSON.parse(raw) as Partial<QuestionPayload>;
  const prompt = String(data.prompt ?? "").trim();
  const kind = data.kind === "multiple" ? "multiple" : "single";
  const rawOptions = Array.isArray(data.options) ? data.options.map((o) => String(o).trim()) : [];
  const rawCorrect = new Set(Array.isArray(data.correct) ? data.correct.filter(Number.isInteger) : []);

  // Drop empty options and re-index the correct answers accordingly.
  const options: string[] = [];
  const correct: number[] = [];
  rawOptions.forEach((option, index) => {
    if (!option) return;
    if (rawCorrect.has(index)) correct.push(options.length);
    options.push(option);
  });

  if (!prompt) throw new FormError("Write the question.");
  if (options.length < 2) throw new FormError("Add at least two answer options.");
  if (correct.length === 0) throw new FormError("Mark at least one option as correct.");
  if (kind === "single" && correct.length !== 1) throw new FormError("A single-choice question needs exactly one correct option.");
  const imagePath = data.image_path ? String(data.image_path) : null;
  if (imagePath && (imagePath.includes("..") || imagePath.startsWith("/"))) throw new FormError("Invalid image.");

  return { prompt, kind, options, correct, explanation: String(data.explanation ?? "").trim(), image_path: imagePath };
}

export async function saveQuestion(partId: string, questionId: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  let q;
  try {
    q = parseQuestion(formData);
  } catch (error) {
    return { error: errorMessage(error) };
  }

  const supabase = await createClient();
  let id = questionId;
  if (id) {
    const { data: existing } = await supabase.from("quiz_questions").select("image_path").eq("id", id).maybeSingle();
    const { error } = await supabase
      .from("quiz_questions")
      .update({ prompt: q.prompt, kind: q.kind, options: q.options, image_path: q.image_path })
      .eq("id", id);
    if (error) return { error: error.message };
    if (existing?.image_path && existing.image_path !== q.image_path) {
      await supabase.storage.from(MEDIA_BUCKET).remove([existing.image_path]);
    }
  } else {
    const { data: last } = await supabase
      .from("quiz_questions")
      .select("sort_order")
      .eq("part_id", partId)
      .order("sort_order", { ascending: false })
      .limit(1);
    const { data, error } = await supabase
      .from("quiz_questions")
      .insert({ part_id: partId, prompt: q.prompt, kind: q.kind, options: q.options, image_path: q.image_path, sort_order: (last?.[0]?.sort_order ?? 0) + 1 })
      .select("id")
      .single();
    if (error) return { error: error.message };
    id = data.id as string;
  }

  const { error: keyError } = await supabase
    .from("quiz_answer_keys")
    .upsert({ question_id: id, correct: q.correct, explanation: q.explanation || null });
  if (keyError) return { error: keyError.message };

  refresh();
  return { success: questionId ? "Question saved." : "Question added." };
}

export async function deleteQuestion(questionId: string) {
  await requireAdmin();
  if (!isUuid(questionId)) return;
  const supabase = await createClient();
  const { data: existing } = await supabase.from("quiz_questions").select("image_path").eq("id", questionId).maybeSingle();
  const { error } = await supabase.from("quiz_questions").delete().eq("id", questionId);
  if (error) throw new Error(error.message);
  if (existing?.image_path) await supabase.storage.from(MEDIA_BUCKET).remove([existing.image_path]);
  refresh();
}

export async function moveQuestion(partId: string, questionId: string, direction: "up" | "down") {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase.from("quiz_questions").select("id, sort_order, created_at").eq("part_id", partId);
  const ordered = sortParts(data ?? []);
  await reorder(ordered, questionId, direction, (id, sort_order) => supabase.from("quiz_questions").update({ sort_order }).eq("id", id));
  refresh();
}

// --- records -----------------------------------------------------------------

/** Record that a user completed a training in person (e.g. a practical sign-off). */
export async function signOffTraining(userId: string, moduleId: string) {
  const admin = await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase
    .from("training_completions")
    .insert({ user_id: userId, module_id: moduleId, signed_off_by: admin.id, note: "Signed off by an administrator" });
  if (error) throw new Error(error.message);
  refresh();
}

// --- helpers -----------------------------------------------------------------

async function reorder(
  ordered: { id: string; sort_order: number }[],
  id: string,
  direction: "up" | "down",
  save: (id: string, sortOrder: number) => PromiseLike<{ error: { message: string } | null }>,
) {
  const index = ordered.findIndex((item) => item.id === id);
  const target = direction === "up" ? index - 1 : index + 1;
  if (index === -1 || target < 0 || target >= ordered.length) return;
  const items = [...ordered];
  [items[index], items[target]] = [items[target], items[index]];
  const updates = items
    .map((item, i) => ({ id: item.id, sort_order: i + 1, changed: item.sort_order !== i + 1 }))
    .filter((item) => item.changed);
  const results = await Promise.all(updates.map((u) => save(u.id, u.sort_order)));
  const failed = results.find((r) => r.error);
  if (failed?.error) throw new Error(failed.error.message);
}
