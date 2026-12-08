"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { type FormState, text } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/utils";

/** Give a user access to a machine. The form sends user_id and machine_id (one of them from a dropdown). */
export async function grantMachineAccess(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const userId = text(formData, "user_id");
  const machineId = text(formData, "machine_id");
  if (!userId || !isUuid(userId)) return { error: "Choose a person." };
  if (!machineId || !isUuid(machineId)) return { error: "Choose a machine." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("machine_authorizations")
    .insert({ user_id: userId, machine_id: machineId, note: text(formData, "note") });
  if (error) {
    return { error: error.code === "23505" ? "This person already has access to that machine." : error.message };
  }
  revalidatePath("/", "layout");
  return { success: "Access given." };
}

export async function revokeMachineAccess(authorizationId: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("machine_authorizations").delete().eq("id", authorizationId);
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
}
