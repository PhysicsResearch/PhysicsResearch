import type { Tone } from "./config";
import type { TrainingCompletion, TrainingModule, TrainingPart, TrainingProgress } from "./types";

export type ModuleState = "not_started" | "in_progress" | "completed" | "expired";

export type ModuleStatus = {
  state: ModuleState;
  done: number;
  total: number;
  /** Most recent time the user finished the whole module. */
  completedAt: string | null;
  /** When that completion stops being valid (null = never expires). */
  validUntil: Date | null;
};

export const moduleStateLabel: Record<ModuleState, string> = {
  not_started: "Not started",
  in_progress: "In progress",
  completed: "Completed",
  expired: "Expired",
};

export const moduleStateTone: Record<ModuleState, Tone> = {
  not_started: "gray",
  in_progress: "blue",
  completed: "green",
  expired: "red",
};

export function addMonths(iso: string, months: number) {
  const date = new Date(iso);
  date.setUTCMonth(date.getUTCMonth() + months);
  return date;
}

export function moduleStatus(
  module: Pick<TrainingModule, "id" | "valid_months">,
  parts: Pick<TrainingPart, "id" | "module_id">[],
  progress: Pick<TrainingProgress, "part_id">[],
  completions: Pick<TrainingCompletion, "module_id" | "completed_at">[],
  now = new Date(),
): ModuleStatus {
  const partIds = parts.filter((p) => p.module_id === module.id).map((p) => p.id);
  const donePartIds = new Set(progress.map((p) => p.part_id));
  const total = partIds.length;
  const done = partIds.filter((id) => donePartIds.has(id)).length;

  const completedAt =
    completions
      .filter((c) => c.module_id === module.id)
      .map((c) => c.completed_at)
      .sort()
      .at(-1) ?? null;
  const validUntil = completedAt && module.valid_months ? addMonths(completedAt, module.valid_months) : null;
  const isValid = completedAt !== null && (validUntil === null || validUntil > now);

  const base = { done, total, completedAt, validUntil };
  if (isValid) return { state: "completed", ...base };
  if (done > 0) return { state: "in_progress", ...base };
  if (completedAt) return { state: "expired", ...base };
  return { state: "not_started", ...base };
}

/** Parts in the order users take them. */
export function sortParts<T extends Pick<TrainingPart, "sort_order" | "created_at" | "id">>(parts: T[]) {
  return [...parts].sort(
    (a, b) =>
      a.sort_order - b.sort_order ||
      a.created_at.localeCompare(b.created_at) ||
      a.id.localeCompare(b.id),
  );
}
