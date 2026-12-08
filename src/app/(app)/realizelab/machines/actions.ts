"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requireMember } from "@/lib/auth";
import { machineStatuses, maintenanceKinds } from "@/lib/config";
import {
  customFields,
  dateOrNull,
  errorMessage,
  FormError,
  type FormState,
  numberOrNull,
  requiredText,
  text,
  urlOrNull,
} from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";

function machineFromForm(formData: FormData) {
  const status = text(formData, "status") ?? "operational";
  if (!machineStatuses.some((s) => s.value === status)) throw new FormError("Choose a valid status.");
  return {
    name: requiredText(formData, "name", "Name"),
    category: text(formData, "category"),
    manufacturer: text(formData, "manufacturer"),
    model: text(formData, "model"),
    serial_number: text(formData, "serial_number"),
    location: text(formData, "location"),
    status,
    acquisition_date: dateOrNull(formData, "acquisition_date", "Acquisition date"),
    cost: numberOrNull(formData, "cost", "Cost"),
    vendor: text(formData, "vendor"),
    funding_source: text(formData, "funding_source"),
    warranty_until: dateOrNull(formData, "warranty_until", "Warranty end"),
    manual_url: urlOrNull(formData, "manual_url", "Manual / documentation link"),
    required_module_id: text(formData, "required_module_id"),
    notes: text(formData, "notes"),
    custom_fields: customFields(formData),
  };
}

export async function saveMachine(machineId: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  let values;
  try {
    values = machineFromForm(formData);
  } catch (error) {
    return { error: errorMessage(error) };
  }

  const supabase = await createClient();
  const { data, error } = machineId
    ? await supabase.from("machines").update(values).eq("id", machineId).select("id").single()
    : await supabase.from("machines").insert(values).select("id").single();
  if (error) return { error: error.message };

  revalidatePath("/realizelab", "layout");
  redirect(`/realizelab/machines/${data.id}`);
}

export async function deleteMachine(machineId: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("machines").delete().eq("id", machineId);
  if (error) throw new Error(error.message);
  revalidatePath("/realizelab", "layout");
  redirect("/realizelab/machines");
}

export async function addMaintenanceLog(machineId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireMember();
  let values;
  try {
    const kind = text(formData, "kind") ?? "routine";
    if (!maintenanceKinds.some((k) => k.value === kind)) throw new FormError("Choose a valid type.");
    values = {
      machine_id: machineId,
      kind,
      performed_on: dateOrNull(formData, "performed_on", "Date") ?? new Date().toISOString().slice(0, 10),
      description: requiredText(formData, "description", "Description"),
      performed_by: text(formData, "performed_by"),
      cost: numberOrNull(formData, "cost", "Cost"),
      next_due: dateOrNull(formData, "next_due", "Next due date"),
    };
  } catch (error) {
    return { error: errorMessage(error) };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("maintenance_logs").insert(values);
  if (error) return { error: error.message };

  // An issue report or a repair can also update the machine's status.
  const newStatus = text(formData, "set_status");
  if (newStatus && machineStatuses.some((s) => s.value === newStatus)) {
    const { error: statusError } = await supabase.rpc("set_machine_status", {
      p_machine_id: machineId,
      p_status: newStatus,
    });
    if (statusError) return { error: `Entry saved, but the status could not be changed: ${statusError.message}` };
  }

  revalidatePath("/realizelab", "layout");
  return { success: "Maintenance entry added." };
}

export async function deleteMaintenanceLog(logId: string, machineId: string) {
  await requireMember();
  const supabase = await createClient();
  const { error } = await supabase.from("maintenance_logs").delete().eq("id", logId);
  if (error) throw new Error(error.message);
  revalidatePath(`/realizelab/machines/${machineId}`);
}
