"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireMember } from "@/lib/auth";
import { chemicalStatuses, filamentStatuses, materialLeftOptions, optionLabel } from "@/lib/config";
import { formatNumber } from "@/lib/format";
import { dateOrNull, errorMessage, FormError, type FormState, numberOrNull, requiredText, text } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";
import type { WithdrawalResult } from "@/lib/types";

export type ItemType = "chemical" | "filament";

/** Register that a member took material out of the stock. */
export async function recordWithdrawal(itemType: ItemType, itemId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireMember();
  let values;
  try {
    const amount = numberOrNull(formData, "amount", "Amount");
    if (amount === null || amount <= 0) throw new FormError("Enter how much you took.");
    const materialLeft = text(formData, "material_left");
    if (!materialLeftOptions.some((o) => o.value === materialLeft)) throw new FormError("Say whether there is any material left.");
    values = {
      p_item_type: itemType,
      p_item_id: itemId,
      p_amount: amount,
      p_unit: text(formData, "unit"),
      p_purpose: requiredText(formData, "purpose", "Purpose"),
      p_project: text(formData, "project"),
      p_taken_on: dateOrNull(formData, "taken_on", "Date"),
      p_material_left: materialLeft,
    };
  } catch (error) {
    return { error: errorMessage(error) };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("record_withdrawal", values);
  if (error) return { error: error.message };
  const result = data as WithdrawalResult;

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

  revalidatePath("/realizelab", "layout");
  return { success: `Registered. ${changes.length ? `Updated ${changes.join(" and ")}.` : ""}`.trim() };
}

export async function deleteWithdrawal(withdrawalId: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("withdrawals").delete().eq("id", withdrawalId);
  if (error) throw new Error(error.message);
  revalidatePath("/realizelab", "layout");
}
