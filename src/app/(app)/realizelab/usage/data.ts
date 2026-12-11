import type { createClient } from "@/lib/supabase/server";
import type { Profile, Withdrawal } from "@/lib/types";
import { unwrap } from "@/lib/utils";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export type WithdrawalRow = Withdrawal & {
  profile: Pick<Profile, "full_name" | "email"> | null;
  editor: Pick<Profile, "full_name" | "email"> | null;
  chemical?: { id: string; name: string } | null;
  filament?: { id: string; name: string } | null;
};

// Two links to profiles (who took it, who last edited it): name the one to follow.
export const withdrawalSelect =
  "*, profile:profiles!withdrawals_user_id_fkey(full_name, email), editor:profiles!withdrawals_edited_by_fkey(full_name, email)";

/** Usage history of one chemical or filament, newest first. */
export async function itemUsage(supabase: Supabase, column: "chemical_id" | "filament_id", itemId: string) {
  return unwrap<WithdrawalRow[]>(
    await supabase
      .from("withdrawals")
      .select(withdrawalSelect)
      .eq(column, itemId)
      .order("taken_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(200),
  );
}

/** Project names used before, for the suggestions in the form. */
export async function knownProjects(supabase: Supabase) {
  const rows = unwrap<{ project: string }[]>(
    await supabase.from("withdrawals").select("project").not("project", "is", null).order("created_at", { ascending: false }).limit(1000),
  );
  return [...new Set(rows.map((r) => r.project))].sort((a, b) => a.localeCompare(b));
}
