"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Role } from "@/lib/types";

const roles: Role[] = ["pending", "member", "admin"];

export async function setRole(userId: string, role: Role) {
  await requireAdmin();
  if (!roles.includes(role)) throw new Error("Unknown role");
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_user_role", { p_user_id: userId, p_role: role });
  if (error) throw new Error(error.message);
  revalidatePath("/admin");
}

/** Inactive: the person left the group. They lose access, but their records are kept. */
export async function setActive(userId: string, active: boolean) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_user_active", { p_user_id: userId, p_active: active });
  if (error) throw new Error(error.message);
  revalidatePath("/admin", "layout");
}

/**
 * Deletes the person's account and their personal records (training results,
 * access, bookings, chemical work records). Also used to reject a request to join.
 */
export async function deleteUser(userId: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_user", { p_user_id: userId });
  if (error) throw new Error(error.message);
  revalidatePath("/admin", "layout");
  redirect("/admin");
}
