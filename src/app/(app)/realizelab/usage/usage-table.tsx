import Link from "next/link";
import { SubmitButton } from "@/components/form-controls";
import { Badge, tableClass } from "@/components/ui";
import { displayName } from "@/lib/auth";
import { materialLeftOptions, optionLabel, optionTone } from "@/lib/config";
import { formatDate, formatNumber } from "@/lib/format";
import { deleteWithdrawal } from "./actions";
import type { WithdrawalRow } from "./data";

/** Table of usage-log entries. With showItem, the chemical or filament is shown as well. */
export function UsageTable({ rows, canDelete, showItem = false }: { rows: WithdrawalRow[]; canDelete: boolean; showItem?: boolean }) {
  if (rows.length === 0) return <p className="text-sm text-slate-500">Nothing has been taken out yet.</p>;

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
            {canDelete && <th className={tableClass.th} />}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((w) => (
            <tr key={w.id} className={tableClass.row}>
              <td className={`${tableClass.td} whitespace-nowrap`}>{formatDate(w.taken_on)}</td>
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
              {canDelete && (
                <td className={`${tableClass.td} text-right`}>
                  <form action={deleteWithdrawal.bind(null, w.id)}>
                    <SubmitButton
                      variant="dangerGhost"
                      className="px-2 py-1 text-xs"
                      confirm="Delete this entry? The stock is not changed back automatically."
                    >
                      Delete
                    </SubmitButton>
                  </form>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
