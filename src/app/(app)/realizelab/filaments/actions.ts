"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { filamentStatuses } from "@/lib/config";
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
import { createClient } from "@/lib/supabase/server";

function wholeNumber(formData: FormData, name: string, label: string, min: number) {
  const value = numberOrNull(formData, name, label);
  if (value !== null && (!Number.isInteger(value) || value < min)) {
    throw new FormError(`${label} must be a whole number${min > 0 ? " above 0" : " (0 or more)"}.`);
  }
  return value;
}

function filamentFromForm(formData: FormData) {
  const status = text(formData, "status") ?? "in_stock";
  if (!filamentStatuses.some((s) => s.value === status)) throw new FormError("Choose a valid status.");
  const unitPrice = numberOrNull(formData, "unit_price", "Price per spool");
  if (unitPrice !== null && unitPrice < 0) throw new FormError("Price per spool cannot be negative.");
  const diameter = numberOrNull(formData, "diameter_mm", "Diameter");
  if (diameter !== null && (diameter <= 0 || diameter >= 100)) throw new FormError("Diameter must be in millimetres, e.g. 1.75.");

  return {
    name: requiredText(formData, "name", "Name"),
    brand: text(formData, "brand"),
    material: text(formData, "material"),
    color: text(formData, "color"),
    diameter_mm: diameter,
    spool_weight_g: wholeNumber(formData, "spool_weight_g", "Spool weight", 1),
    quantity: wholeNumber(formData, "quantity", "Number of spools", 0),
    unit_price: unitPrice,
    supplier: text(formData, "supplier"),
    product_url: urlOrNull(formData, "product_url", "Product page"),
    status,
    ordered_on: dateOrNull(formData, "ordered_on", "Ordered on"),
    received_on: dateOrNull(formData, "received_on", "Received on"),
    location: text(formData, "location"),
    notes: text(formData, "notes"),
    custom_fields: customFields(formData),
  };
}

export async function saveFilament(filamentId: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  let values;
  try {
    values = filamentFromForm(formData);
  } catch (error) {
    return { error: errorMessage(error) };
  }

  const supabase = await createClient();
  const { data, error } = filamentId
    ? await supabase.from("filaments").update(values).eq("id", filamentId).select("id").single()
    : await supabase.from("filaments").insert(values).select("id").single();
  if (error) return { error: error.message };

  revalidatePath("/realizelab", "layout");
  redirect(`/realizelab/filaments/${data.id}`);
}

/** An ordered filament arrived: put it in stock and record today's date. */
export async function markFilamentReceived(filamentId: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { data: existing } = await supabase.from("filaments").select("received_on").eq("id", filamentId).maybeSingle();
  const { error } = await supabase
    .from("filaments")
    .update({ status: "in_stock", received_on: existing?.received_on ?? today() })
    .eq("id", filamentId);
  if (error) throw new Error(error.message);
  revalidatePath("/realizelab", "layout");
}

export async function deleteFilament(filamentId: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("filaments").delete().eq("id", filamentId);
  if (error) throw new Error(error.message);
  revalidatePath("/realizelab", "layout");
  redirect("/realizelab/filaments");
}
