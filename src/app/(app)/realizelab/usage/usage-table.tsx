import Link from "next/link";
import { SubmitButton } from "@/components/form-controls";
import { Badge, tableClass } from "@/components/ui";
import { displayName } from "@/lib/auth";
import { materialLeftOptions, optionLabel, optionTone } from "@/lib/config";
import { formatDate, formatDateTime, formatNumber } from "@/lib/format";
import type { Profile } from "@/lib/types";
import { deleteWithdrawal } from "./actions";
import type { WithdrawalRow } from "./data";

/**
 * Table of usage-log entries. With showItem, the chemical or filament is shown as well.
 * People can correct or delete their own entries; admins any entry. `returnTo` is
 * the page to come back to after editing.
 */
export function UsageTable({
  rows,
  me,
  returnTo,
  showItem = false,
}: {
  rows: WithdrawalRow[];
  me: Pick<Profile, "id" | "role">;
  returnTo: string;
  showItem?: boolean;
}) {
  if (rows.length === 0) return <p className="text-sm text-slate-500">Nothing has been taken out yet.</p>;

  const canChange = (w: WithdrawalRow) => me.role === "admin" || w.user_id === me.id;
  const anyChangeable = rows.some(canChange);

  return (
    <div className="-mx-5 -mb-5 overflow-x-auto">
      <table className={tableClass.table}>
        <thead>
          <tr>
            <th className={tableClass.th}>Date</th>
            {showItem && <th className={tableClass.th}>Item</th>}
            <th className={tableClass.th}>Taken by</th>
            <th className={`${tableClass.th} text-right`}>Amount</th>
            <th className={tableClass.th}>Purpose</th>
            <th className={tableClass.th}>Material left</th>
            {anyChangeable && (
              <th className={tableClass.th}>
                <span className="sr-only">Actions</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((w) => (
            <tr key={w.id} className={tableClass.row}>
              <td className={`${tableClass.td} whitespace-nowrap`}>
                {formatDate(w.taken_on)}
                {w.edited_at && (
                  <div
                    className="text-xs text-slate-400"
                    title={`Changed ${formatDateTime(w.edited_at)}${w.editor ? ` by ${displayName(w.editor)}` : ""}`}
                  >
                    edited
                  </div>
                )}
              </td>
              {showItem && (
                <td className={tableClass.td}>
                  {w.chemical ? (
                    <Link href={`/realizelab/chemicals/${w.chemical.id}`} className="font-medium text-indigo-700 hover:underline">
                      {w.chemical.name}
                    </Link>
                  ) : w.filament ? (
                    <Link href={`/realizelab/filaments/${w.filament.id}`} className="font-medium text-indigo-700 hover:underline">
                      {w.filament.name}
                    </Link>
                  ) : (
                    "—"
                  )}
                  <div className="text-xs text-slate-500">{w.chemical ? "Chemical" : "Filament"}</div>
                </td>
              )}
              <td className={`${tableClass.td} whitespace-nowrap`}>{w.user_id ? displayName(w.profile) : "Former member"}</td>
              <td className={`${tableClass.td} whitespace-nowrap text-right`}>
                {formatNumber(w.amount)} {w.unit ?? ""}
              </td>
              <td className={`${tableClass.td} min-w-48`}>
                <div className="whitespace-pre-line">{w.purpose}</div>
                {w.project && <div className="text-xs text-slate-500">Project: {w.project}</div>}
              </td>
              <td className={tableClass.td}>
                <Badge tone={optionTone(materialLeftOptions, w.material_left)}>{optionLabel(materialLeftOptions, w.material_left)}</Badge>
              </td>
              {anyChangeable && (
                <td className={`${tableClass.td} text-right`}>
                  {canChange(w) && (
                    <div className="flex justify-end gap-1">
                      <Link
                        href={`/realizelab/usage/${w.id}/edit?next=${encodeURIComponent(returnTo)}`}
                        className="rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      >
                        Edit
                      </Link>
                      <form action={deleteWithdrawal.bind(null, w.id, undefined)}>
                        <SubmitButton
                          variant="dangerGhost"
                          className="!px-2 !py-1 text-xs"
                          confirm="Delete this entry? If the stock of this item is tracked, the amount is added back to it."
                        >
                          Delete
                        </SubmitButton>
                      </form>
                    </div>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
