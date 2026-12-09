"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { type FormState, text } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/utils";

/** All ticked ids sent under one name (checkboxes send the same name once per ticked box). */
function ids(formData: FormData, name: string) {
  return [...new Set(formData.getAll(name).filter((v): v is string => typeof v === "string" && isUuid(v)))];
}

/**
 * Pairs of user_id and item id from a form: one side is fixed (hidden input), the other ticked in a checklist.
 * Returns an error message when one side is missing.
 */
function accessPairs(formData: FormData, itemField: "machine_id" | "chemical_id", itemNoun: string) {
  const users = ids(formData, "user_id");
  const items = ids(formData, itemField);
  if (users.length === 0) return { error: "Tick at least one person." } as const;
  if (items.length === 0) return { error: `Tick at least one ${itemNoun}.` } as const;
  const note = text(formData, "note");
  const rows = users.flatMap((user_id) => items.map((id) => ({ user_id, [itemField]: id, note })));
  const message =
    users.length > 1
      ? `Access given to ${users.length} people.`
      : items.length > 1
        ? `Access given to ${items.length} ${itemNoun}s.`
        : "Access given.";
  return { rows, message } as const;
}

/** Give access to machines in one go (people that already have access are skipped). */
export async function grantMachineAccess(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const pairs = accessPairs(formData, "machine_id", "machine");
  if ("error" in pairs) return { error: pairs.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("machine_authorizations")
    .upsert(pairs.rows, { onConflict: "user_id,machine_id", ignoreDuplicates: true });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { success: pairs.message };
}

/** Allow chemicals in one go (existing access is skipped; forbidden chemicals are refused by the database). */
export async function grantChemicalAccess(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const pairs = accessPairs(formData, "chemical_id", "chemical");
  if ("error" in pairs) return { error: pairs.error };

  const supabase = await createClient();
  const { error } = await supabase
    .from("chemical_authorizations")
    .upsert(pairs.rows, { onConflict: "user_id,chemical_id", ignoreDuplicates: true });
  if (error) {
    if (error.code === "42501") return { error: "One of the ticked chemicals is forbidden in the lab and cannot be assigned." };
    return { error: error.message };
  }
  revalidatePath("/", "layout");
  return { success: pairs.message };
}

export async function revokeMachineAccess(authorizationId: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("machine_authorizations").delete().eq("id", authorizationId);
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
}

export async function revokeChemicalAccess(authorizationId: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("chemical_authorizations").delete().eq("id", authorizationId);
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
}
