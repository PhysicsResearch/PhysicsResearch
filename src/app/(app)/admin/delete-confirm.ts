import { displayName } from "@/lib/auth";
import type { Profile } from "@/lib/types";

/** The question asked before deleting someone. `active`: suggest setting them inactive instead. */
export function deleteConfirm(person: Pick<Profile, "full_name" | "email">, active: boolean) {
  return (
    `Delete ${displayName(person)} for good? Their account is removed, together with their training results, ` +
    "machine and chemical access, bookings and chemical work records. Material they took from stock stays in the usage log as “Former member”." +
    "This cannot be undone." +
    (active ? " To keep their records, set them inactive instead." : "")
  );
}
