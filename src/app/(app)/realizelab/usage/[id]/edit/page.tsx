import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SubmitButton } from "@/components/form-controls";
import { Card, PageHeader } from "@/components/ui";
import { displayName, requireMember } from "@/lib/auth";
import { filamentWithdrawalUnits, units } from "@/lib/config";
import { formatDate, formatDateTime, formatNumber, today } from "@/lib/format";
import { safeNextPath } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";
import type { Chemical, Filament, Profile, Withdrawal } from "@/lib/types";
import { isUuid, unwrap } from "@/lib/utils";
import { deleteWithdrawal } from "../../actions";
import { knownProjects } from "../../data";
import { EditWithdrawalForm } from "../../withdrawal-form";

export const metadata: Metadata = { title: "Edit usage entry" };

type EntryRow = Withdrawal & {
  profile: Pick<Profile, "full_name" | "email"> | null;
  chemical: Pick<Chemical, "id" | "name" | "unit" | "quantity"> | null;
  filament: Pick<Filament, "id" | "name" | "quantity"> | null;
};

export default async function EditUsagePage({ params, searchParams }: PageProps<"/realizelab/usage/[id]/edit">) {
  const profile = await requireMember();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { next } = await searchParams;

  const supabase = await createClient();
  const [entry, projects] = await Promise.all([
    supabase
      .from("withdrawals")
      .select(
        "*, profile:profiles!withdrawals_user_id_fkey(full_name, email), chemical:chemicals(id, name, unit, quantity), filament:filaments(id, name, quantity)",
      )
      .eq("id", id)
      .maybeSingle()
      .then(unwrap<EntryRow | null>),
    knownProjects(supabase),
  ]);
  if (!entry) notFound();

  const item = entry.chemical
    ? { name: entry.chemical.name, href: `/realizelab/chemicals/${entry.chemical.id}` }
    : { name: entry.filament?.name ?? "Deleted item", href: entry.filament ? `/realizelab/filaments/${entry.filament.id}` : "/realizelab/usage" };
  const back = safeNextPath(typeof next === "string" ? next : null, item.href);
  const canChange = profile.role === "admin" || entry.user_id === profile.id;

  let unitHint: string;
  if (entry.chemical) {
    const c = entry.chemical;
    unitHint =
      c.quantity !== null && c.unit
        ? `Stock now: ${formatNumber(c.quantity)} ${c.unit}. Only amounts in ${c.unit} count: the stock is corrected by the difference.`
        : "The stock quantity of this chemical is not tracked; the amount is only logged.";
  } else {
    const q = entry.filament?.quantity ?? null;
    unitHint =
      q !== null
        ? `Stock now: ${formatNumber(q)} spool${q === 1 ? "" : "s"}. Only whole spools count: the stock is corrected by the difference.`
        : "Use “spools” for whole spools or g for part of a spool.";
  }

  return (
    <div className="max-w-xl space-y-6">
      <PageHeader
        title="Edit usage entry"
        back={{ href: back, label: "Back" }}
        description={
          `${item.name} · taken by ${entry.user_id ? displayName(entry.profile) : "a former member"} on ${formatDate(entry.taken_on)}` +
          (entry.edited_at ? ` · last changed ${formatDateTime(entry.edited_at)}` : "")
        }
      />

      {!canChange ? (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          You can only change your own entries. Ask an admin if this one is wrong.
        </p>
      ) : (
        <>
          <Card>
            <EditWithdrawalForm
              withdrawal={entry}
              back={back}
              units={entry.chemical ? units : filamentWithdrawalUnits}
              unitHint={unitHint}
              projects={projects}
              today={today()}
            />
          </Card>

          <Card title="Nothing was used?">
            <p className="mb-3 text-sm text-slate-600">
              If all of it was brought back unused, or the entry was made by mistake, delete it. When the stock of this item is
              tracked, the amount is added back to it.
            </p>
            <form action={deleteWithdrawal.bind(null, entry.id, back)}>
              <SubmitButton variant="danger" pendingText="Deleting…" confirm="Delete this entry? The amount is added back to the stock.">
                Delete entry
              </SubmitButton>
            </form>
          </Card>
        </>
      )}
    </div>
  );
}
