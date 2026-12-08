"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { chemicalStatuses, chemicalUseFrequencies, hazards } from "@/lib/config";
import { today } from "@/lib/format";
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
import { SDS_BUCKET } from "@/lib/media";
import { createClient } from "@/lib/supabase/server";

function chemicalFromForm(formData: FormData) {
  const status = text(formData, "status") ?? "in_stock";
  if (!chemicalStatuses.some((s) => s.value === status)) throw new FormError("Choose a valid status.");
  const sdsPath = text(formData, "sds_path");
  if (sdsPath && (sdsPath.includes("..") || sdsPath.startsWith("/"))) throw new FormError("Invalid file.");
  const validHazards = new Set(hazards.map((h) => h.value));
  const useFrequency = text(formData, "use_frequency");
  if (useFrequency && !chemicalUseFrequencies.some((f) => f.value === useFrequency)) {
    throw new FormError("Choose a valid frequency of use.");
  }

  return {
    name: requiredText(formData, "name", "Name"),
    cas_number: text(formData, "cas_number"),
    formula: text(formData, "formula"),
    category: text(formData, "category"),
    supplier: text(formData, "supplier"),
    catalog_number: text(formData, "catalog_number"),
    product_url: urlOrNull(formData, "product_url", "Product page"),
    quantity: numberOrNull(formData, "quantity", "Quantity"),
    cost: numberOrNull(formData, "cost", "Price"),
    intended_use: text(formData, "intended_use"),
    use_frequency: useFrequency,
    unit: text(formData, "unit"),
    location: text(formData, "location"),
    status,
    hazards: formData.getAll("hazards").filter((h): h is string => typeof h === "string" && validHazards.has(h)),
    sds_path: sdsPath,
    sds_url: urlOrNull(formData, "sds_url", "Safety data sheet link"),
    received_on: dateOrNull(formData, "received_on", "Received on"),
    expires_on: dateOrNull(formData, "expires_on", "Expiry date"),
    notes: text(formData, "notes"),
    custom_fields: customFields(formData),
  };
}

export async function saveChemical(chemicalId: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  let values;
  try {
    values = chemicalFromForm(formData);
  } catch (error) {
    return { error: errorMessage(error) };
  }

  const supabase = await createClient();
  let previousSdsPath: string | null = null;
  if (chemicalId) {
    const { data: existing } = await supabase.from("chemicals").select("sds_path").eq("id", chemicalId).maybeSingle();
    previousSdsPath = existing?.sds_path ?? null;
  }

  const { data, error } = chemicalId
    ? await supabase.from("chemicals").update(values).eq("id", chemicalId).select("id").single()
    : await supabase.from("chemicals").insert(values).select("id").single();
  if (error) return { error: error.message };

  // The safety data sheet was replaced or removed: delete the old file.
  if (previousSdsPath && previousSdsPath !== values.sds_path) {
    await supabase.storage.from(SDS_BUCKET).remove([previousSdsPath]);
  }

  revalidatePath("/realizelab", "layout");
  redirect(`/realizelab/chemicals/${data.id}`);
}

/** An ordered chemical arrived: put it in stock and record today's date. */
export async function markChemicalReceived(chemicalId: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { data: existing } = await supabase.from("chemicals").select("received_on").eq("id", chemicalId).maybeSingle();
  const { error } = await supabase
    .from("chemicals")
    .update({ status: "in_stock", received_on: existing?.received_on ?? today() })
    .eq("id", chemicalId);
  if (error) throw new Error(error.message);
  revalidatePath("/realizelab", "layout");
}

export async function deleteChemical(chemicalId: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { data: existing } = await supabase.from("chemicals").select("sds_path").eq("id", chemicalId).maybeSingle();
  const { error } = await supabase.from("chemicals").delete().eq("id", chemicalId);
  if (error) throw new Error(error.message);
  if (existing?.sds_path) await supabase.storage.from(SDS_BUCKET).remove([existing.sds_path]);
  revalidatePath("/realizelab", "layout");
  redirect("/realizelab/chemicals");
}
