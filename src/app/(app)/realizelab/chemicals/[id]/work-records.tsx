import Link from "next/link";
import { SubmitButton } from "@/components/form-controls";
import { Badge, Card } from "@/components/ui";
import { displayName } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import type { ChemicalWorkRecord, Profile } from "@/lib/types";
import type { WithdrawalRow } from "../../usage/data";
import { deleteWorkRecord, endWorkRecord } from "../work-actions";
import { WorkRecordForm } from "./work-record-form";

export type WorkRecordRow = ChemicalWorkRecord & { person: Pick<Profile, "id" | "full_name" | "email"> | null };

/** "People who worked with it": periods of work with a chemical, with notes. */
export function WorkRecords({
  chemicalId,
  records,
  usage,
  people,
  me,
  today,
}: {
  chemicalId: string;
  records: WorkRecordRow[];
  /** Usage-log entries of this chemical, to point out people without a recorded period. */
  usage: WithdrawalRow[];
  /** Approved people (only passed for admins). */
  people: { id: string; name: string }[];
  me: Pick<Profile, "id" | "role">;
  today: string;
}) {
  const isAdmin = me.role === "admin";
  const personCount = new Set(records.map((r) => r.user_id)).size;

  // People who took material from stock but have no period recorded here.
  const registered = new Set(records.map((r) => r.user_id));
  const fromUsage = new Map<string, { name: string; first: string; last: string }>();
  for (const w of usage) {
    if (!w.user_id || registered.has(w.user_id)) continue;
    const seen = fromUsage.get(w.user_id);
    if (!seen) fromUsage.set(w.user_id, { name: displayName(w.profile), first: w.taken_on, last: w.taken_on });
    else {
      if (w.taken_on < seen.first) seen.first = w.taken_on;
      if (w.taken_on > seen.last) seen.last = w.taken_on;
    }
  }

  return (
    <Card title={`People who worked with it (${personCount})`}>
      <div className="space-y-4">
        {records.length === 0 ? (
          <p className="text-sm text-slate-500">No one has been recorded yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {records.map((r) => {
              const canEdit = isAdmin || r.user_id === me.id;
              return (
                <li key={r.id} className="py-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        {isAdmin ? (
                          <Link href={`/admin/users/${r.user_id}`} className="font-medium text-indigo-700 hover:underline">
                            {displayName(r.person)}
                          </Link>
                        ) : (
                          <span className="font-medium text-slate-900">{displayName(r.person)}</span>
                        )}
                        <span className="text-sm text-slate-600">
                          {formatDate(r.started_on)} – {r.ended_on ? formatDate(r.ended_on) : "now"}
                        </span>
                        {!r.ended_on && <Badge tone="blue">Ongoing</Badge>}
                      </div>
                      {r.note && <p className="mt-1 whitespace-pre-line text-sm text-slate-700">{r.note}</p>}
                    </div>
                    {canEdit && (
                      <div className="flex gap-1">
                        {!r.ended_on && (
                          <form action={endWorkRecord.bind(null, r.id)}>
                            <SubmitButton variant="ghost" className="!px-2 !py-1 text-xs">
                              End today
                            </SubmitButton>
                          </form>
                        )}
                        <form action={deleteWorkRecord.bind(null, r.id)}>
                          <SubmitButton variant="dangerGhost" className="!px-2 !py-1 text-xs" confirm="Delete this entry?">
                            Delete
                          </SubmitButton>
                        </form>
                      </div>
                    )}
                  </div>
                  {canEdit && (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-xs font-medium text-indigo-600 hover:underline">Edit period or note</summary>
                      <div className="mt-2 rounded-md border border-slate-200 p-3">
                        <WorkRecordForm chemicalId={chemicalId} record={r} currentUserId={me.id} today={today} />
                      </div>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {fromUsage.size > 0 && (
          <p className="rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600">
            Took material from stock but have no period recorded here (usage log):{" "}
            {[...fromUsage.values()]
              .map((u) => `${u.name} (${u.first === u.last ? formatDate(u.first) : `${formatDate(u.first)} – ${formatDate(u.last)}`})`)
              .join("; ")}
            .
          </p>
        )}

        <div className="border-t border-slate-100 pt-4">
          <h3 className="mb-2 text-sm font-medium text-slate-700">{isAdmin ? "Add a period" : "Add the period you worked with it"}</h3>
          <WorkRecordForm chemicalId={chemicalId} people={isAdmin ? people : undefined} currentUserId={me.id} today={today} />
        </div>
      </div>
    </Card>
  );
}
