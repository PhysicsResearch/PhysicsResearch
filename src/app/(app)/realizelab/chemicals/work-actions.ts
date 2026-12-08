"use server";

import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/auth";
import { today } from "@/lib/format";
import { dateOrNull, errorMessage, FormError, type FormState, text } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/utils";

function periodFromForm(formData: FormData) {
  const startedOn = dateOrNull(formData, "started_on", "From");
  if (!startedOn) throw new FormError("Enter the date you started working with it.");
  const endedOn = dateOrNull(formData, "ended_on", "Until");
  if (endedOn && endedOn < startedOn) throw new FormError("“Until” cannot be before “From”.");
  if (startedOn > today()) throw new FormError("“From” cannot be in the future.");
  return { started_on: startedOn, ended_on: endedOn, note: text(formData, "note") };
}

/**
 * Add (recordId null) or edit a period of work with a chemical.
 * Members can only record their own periods; admins can pick the person (user_id).
 * Row level security enforces the same rules in the database.
 */
export async function saveWorkRecord(
  chemicalId: string,
  recordId: string | null,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const profile = await requireMember();
  let values;
  try {
    values = periodFromForm(formData);
  } catch (error) {
    return { error: errorMessage(error) };
  }

  const supabase = await createClient();
  if (recordId) {
    const { data, error } = await supabase.from("chemical_work_records").update(values).eq("id", recordId).select("id");
    if (error) return { error: error.message };
    if (!data?.length) return { error: "You can only change your own entries." };
  } else {
    let userId = profile.id;
    const chosen = text(formData, "user_id");
    if (profile.role === "admin" && chosen) {
      if (!isUuid(chosen)) return { error: "Choose a person." };
      userId = chosen;
    }
    const { error } = await supabase.from("chemical_work_records").insert({ ...values, chemical_id: chemicalId, user_id: userId });
    if (error) return { error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: recordId ? "Saved." : "Added." };
}

/** Close an ongoing period today. */
export async function endWorkRecord(recordId: string) {
  await requireMember();
  const supabase = await createClient();
  const { error } = await supabase.from("chemical_work_records").update({ ended_on: today() }).eq("id", recordId).is("ended_on", null);
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
}

export async function deleteWorkRecord(recordId: string) {
  await requireMember();
  const supabase = await createClient();
  const { error } = await supabase.from("chemical_work_records").delete().eq("id", recordId);
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
}
