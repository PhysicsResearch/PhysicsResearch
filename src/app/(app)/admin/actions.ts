"use server";

import { revalidatePath } from "next/cache";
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
