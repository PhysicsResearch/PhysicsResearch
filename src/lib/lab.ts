import type { MaintenanceLog } from "./types";

/**
 * The upcoming maintenance date of a machine: the "next due" date of the most
 * recent log entry that has one.
 */
export function nextMaintenanceDue(logs: Pick<MaintenanceLog, "performed_on" | "next_due" | "created_at">[]) {
  const withDue = logs
    .filter((log) => log.next_due)
    .sort((a, b) => b.performed_on.localeCompare(a.performed_on) || b.created_at.localeCompare(a.created_at));
  return withDue[0]?.next_due ?? null;
}

/** Makes user input safe to use inside a PostgREST `or(...)` filter. */
export function searchTerm(value: string | string[] | undefined) {
  if (typeof value !== "string") return "";
  return value.replace(/[,()*%\\:"']/g, " ").trim().slice(0, 100);
}
