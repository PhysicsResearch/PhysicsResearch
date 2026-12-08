"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { type FormState, text } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";

export async function updateName(_prev: FormState, formData: FormData): Promise<FormState> {
  const profile = await requireUser();
  const fullName = text(formData, "full_name");
  if (!fullName) return { error: "Enter your name." };

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ full_name: fullName }).eq("id", profile.id);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { success: "Name saved." };
}

export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser();
  const password = formData.get("password");
  const confirm = formData.get("confirm");
  if (typeof password !== "string" || password.length < 8) return { error: "Choose a password of at least 8 characters." };
  if (password !== confirm) return { error: "The passwords do not match." };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };
  return { success: "Password changed." };
}
