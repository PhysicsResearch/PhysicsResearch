"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireMember } from "@/lib/auth";
import { chemicalStatuses, filamentStatuses, materialLeftOptions, optionLabel } from "@/lib/config";
import { formatNumber } from "@/lib/format";
import { dateOrNull, errorMessage, FormError, type FormState, numberOrNull, requiredText, safeNextPath, text } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";
import type { WithdrawalResult } from "@/lib/types";

export type ItemType = "chemical" | "filament";

/** The fields of the "Take from stock" form, checked. */
function withdrawalValues(formData: FormData) {
  const amount = numberOrNull(formData, "amount", "Amount");
  if (amount === null || amount <= 0) throw new FormError("Enter how much you took.");
  const materialLeft = text(formData, "material_left");
  if (!materialLeftOptions.some((o) => o.value === materialLeft)) throw new FormError("Say whether there is any material left.");
  return {
    p_amount: amount,
    p_unit: text(formData, "unit"),
    p_purpose: requiredText(formData, "purpose", "Purpose"),
    p_project: text(formData, "project"),
    p_taken_on: dateOrNull(formData, "taken_on", "Date"),
    p_material_left: materialLeft,
  };
}

/** "stock 12 → 10 g and status “Running low”", or "" when nothing changed. */
function stockChanges(itemType: ItemType, result: WithdrawalResult) {
  const statuses = itemType === "chemical" ? chemicalStatuses : filamentStatuses;
  const changes: string[] = [];
  if (result.quantity_before !== null && result.quantity_after !== result.quantity_before) {
    changes.push(
      `stock ${formatNumber(result.quantity_before)} → ${formatNumber(result.quantity_after)} ${result.unit ?? ""}`.trim(),
    );
  }
  if (result.status_after !== result.status_before) {
    changes.push(`status “${optionLabel(statuses, result.status_after)}”`);
  }
  return changes.join(" and ");
}

function revalidateUsage() {
  revalidatePath("/realizelab", "layout");
  revalidatePath("/admin", "layout");
}

/** Register that a member took material out of the stock. */
export async function recordWithdrawal(itemType: ItemType, itemId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireMember();
  let values;
  try {
    values = { p_item_type: itemType, p_item_id: itemId, ...withdrawalValues(formData) };
  } catch (error) {
    return { error: errorMessage(error) };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("record_withdrawal", values);
  if (error) return { error: error.message };
  const changes = stockChanges(itemType, data as WithdrawalResult);

  revalidateUsage();
  return { success: `Registered. ${changes ? `Updated ${changes}.` : ""}`.trim() };
}

/**
 * Correct a usage-log entry (your own, or any entry for admins). The stock is
 * corrected by the difference. Afterwards, go back to `next`.
 */
export async function updateWithdrawal(withdrawalId: string, next: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireMember();
  let values;
  try {
    values = { p_id: withdrawalId, ...withdrawalValues(formData) };
  } catch (error) {
    return { error: errorMessage(error) };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_withdrawal", values);
  if (error) return { error: error.message };

  revalidateUsage();
  redirect(safeNextPath(next, "/realizelab/usage"));
}

/** Delete a usage-log entry (your own, or any entry for admins); the amount goes back into the stock. */
export async function deleteWithdrawal(withdrawalId: string, next?: string) {
  await requireMember();
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_withdrawal", { p_id: withdrawalId });
  if (error) throw new Error(error.message);
  revalidateUsage();
  if (typeof next === "string") redirect(safeNextPath(next, "/realizelab/usage"));
}
