import type { createClient } from "@/lib/supabase/server";
import { moduleStatus } from "@/lib/training";
import type { Profile, TrainingAssignment, TrainingCompletion, TrainingModule, TrainingPart, TrainingProgress } from "@/lib/types";
import { unwrap } from "@/lib/utils";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export type MyAssignment = TrainingAssignment & { assigner: Pick<Profile, "full_name" | "email"> | null };

export const assignmentSelect = "*, assigner:profiles!training_assignments_assigned_by_fkey(full_name, email)";

/**
 * One person's trainings: the trainings they can see, how far they are with each, and which ones an
 * admin assigned to them. `publishedOnly` leaves out drafts (which only admins can see anyway).
 */
export async function loadMyTrainings(supabase: Supabase, userId: string, { publishedOnly = false } = {}) {
  const modulesQuery = supabase.from("training_modules").select("*").order("sort_order").order("title");
  const [modules, parts, progress, completions, assignments] = await Promise.all([
    (publishedOnly ? modulesQuery.eq("is_published", true) : modulesQuery).then(unwrap<TrainingModule[]>),
    supabase.from("training_parts").select("id, module_id").then(unwrap<Pick<TrainingPart, "id" | "module_id">[]>),
    supabase.from("training_progress").select("part_id").eq("user_id", userId).then(unwrap<Pick<TrainingProgress, "part_id">[]>),
    supabase
      .from("training_completions")
      .select("module_id, completed_at")
      .eq("user_id", userId)
      .then(unwrap<Pick<TrainingCompletion, "module_id" | "completed_at">[]>),
    supabase
      .from("training_assignments")
      .select(assignmentSelect)
      .eq("user_id", userId)
      .order("assigned_at")
      .then(unwrap<MyAssignment[]>),
  ]);

  return {
    modules,
    assignments,
    assignedIds: new Set(assignments.map((a) => a.module_id)),
    statusOf: (m: Pick<TrainingModule, "id" | "valid_months">) => moduleStatus(m, parts, progress, completions),
  };
}

export type MyTrainings = Awaited<ReturnType<typeof loadMyTrainings>>;
