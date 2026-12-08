"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { QuizResult } from "@/lib/types";
import { isUuid } from "@/lib/utils";

/** Mark a reading/video part as done and go to the next part. */
export async function completePart(moduleId: string, partId: string, nextPartId: string | null) {
  await requireMember();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("complete_part", { p_part_id: partId });
  if (error) throw new Error(error.message);
  revalidatePath("/realizelab", "layout");
  if (nextPartId) redirect(`/realizelab/training/${moduleId}/${nextPartId}`);
  redirect(`/realizelab/training/${moduleId}${data?.module_completed ? "?completed=1" : ""}`);
}

/** Send quiz answers to the database, which grades them. */
export async function submitQuizAnswers(
  partId: string,
  answers: Record<string, number[]>,
): Promise<{ result?: QuizResult; error?: string }> {
  await requireMember();
  const clean: Record<string, number[]> = {};
  for (const [questionId, selected] of Object.entries(answers)) {
    if (isUuid(questionId) && Array.isArray(selected)) {
      clean[questionId] = selected.filter((n) => Number.isInteger(n) && n >= 0);
    }
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("submit_quiz", { p_part_id: partId, p_answers: clean });
  if (error) return { error: error.message };
  revalidatePath("/realizelab", "layout");
  return { result: data as QuizResult };
}

/** Clear the user's progress so the training can be taken again. */
export async function restartModule(moduleId: string, firstPartId: string | null) {
  await requireMember();
  const supabase = await createClient();
  const { error } = await supabase.rpc("restart_module", { p_module_id: moduleId });
  if (error) throw new Error(error.message);
  revalidatePath("/realizelab", "layout");
  redirect(firstPartId ? `/realizelab/training/${moduleId}/${firstPartId}` : `/realizelab/training/${moduleId}`);
}
