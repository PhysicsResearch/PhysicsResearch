import type { Metadata } from "next";
import Link from "next/link";
import { Badge, ButtonLink, EmptyState, inputClass, PageHeader, tableClass } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { machineStatuses, optionLabel, optionTone, warnDays } from "@/lib/config";
import { daysUntil, formatDate } from "@/lib/format";
import { nextMaintenanceDue, searchTerm } from "@/lib/lab";
import { createClient } from "@/lib/supabase/server";
import type { MaintenanceLog, Machine } from "@/lib/types";
import { unwrap } from "@/lib/utils";

export const metadata: Metadata = { title: "Machines" };

type Row = Machine & { maintenance_logs: Pick<MaintenanceLog, "performed_on" | "next_due" | "created_at">[] };

export default async function MachinesPage({ searchParams }: PageProps<"/realizelab/machines">) {
  const profile = await requireMember();
  const params = await searchParams;
  const q = searchTerm(params.q);
  const status = typeof params.status === "string" ? params.status : "";

  const supabase = await createClient();
  let query = supabase.from("machines").select("*, maintenance_logs(performed_on, next_due, created_at)").order("name");
  if (q) {
    query = query.or(
      ["name", "serial_number", "model", "manufacturer", "category", "location"].map((c) => `${c}.ilike.*${q}*`).join(","),
    );
  }
  if (status) query = query.eq("status", status);
  const [machines, myAccess] = await Promise.all([
    query.then(unwrap<Row[]>),
    supabase.from("machine_authorizations").select("machine_id").eq("user_id", profile.id).then(unwrap<{ machine_id: string }[]>),
  ]);
  const mine = new Set(myAccess.map((a) => a.machine_id));

  return (
    <div>
      <PageHeader
        title="Machines"
        description="Equipment inventory with serial numbers, purchase details and maintenance history."
        actions={profile.role === "admin" && <ButtonLink href="/realizelab/machines/new">+ Add machine</ButtonLink>}
      />

      <form className="mb-4 flex flex-wrap gap-2" role="search">
        <input name="q" defaultValue={q} placeholder="Search name, serial number, model…" className={`${inputClass} max-w-sm`} />
        <select name="status" defaultValue={status} className={`${inputClass} w-auto`}>
          <option value="">All statuses</option>
          {machineStatuses.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <button type="submit" className="rounded-md bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-900">
          Filter
        </button>
        {(q || status) && (
          <Link href="/realizelab/machines" className="self-center text-sm text-slate-500 hover:text-slate-800">
            Clear
          </Link>
        )}
      </form>

      {machines.length === 0 ? (
        <EmptyState title={q || status ? "No machines match your filters." : "No machines yet."}>
          {profile.role === "admin" && !q && !status && "Use “Add machine” to register the first one."}
        </EmptyState>
      ) : (
        <div className={tableClass.wrapper}>
          <table className={tableClass.table}>
            <thead>
              <tr>
                <th className={tableClass.th}>Name</th>
                <th className={tableClass.th}>Model</th>
                <th className={tableClass.th}>Serial number</th>
                <th className={tableClass.th}>Location</th>
                <th className={tableClass.th}>Status</th>
                <th className={tableClass.th}>Your access</th>
                <th className={tableClass.th}>Acquired</th>
                <th className={tableClass.th}>Next maintenance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {machines.map((m) => {
                const due = nextMaintenanceDue(m.maintenance_logs);
                const days = due ? daysUntil(due) : null;
                return (
                  <tr key={m.id} className={tableClass.row}>
                    <td className={tableClass.td}>
                      <Link href={`/realizelab/machines/${m.id}`} className="font-medium text-indigo-700 hover:underline">
                        {m.name}
                      </Link>
                      {m.category && <div className="text-xs text-slate-500">{m.category}</div>}
                    </td>
                    <td className={tableClass.td}>{[m.manufacturer, m.model].filter(Boolean).join(" ") || "—"}</td>
                    <td className={`${tableClass.td} font-mono text-xs`}>{m.serial_number || "—"}</td>
                    <td className={tableClass.td}>{m.location || "—"}</td>
                    <td className={tableClass.td}>
                      <Badge tone={optionTone(machineStatuses, m.status)}>{optionLabel(machineStatuses, m.status)}</Badge>
                    </td>
                    <td className={tableClass.td}>
                      {mine.has(m.id) ? <Badge tone="green">✓ Allowed</Badge> : <span className="text-xs text-slate-400">Not given</span>}
                    </td>
                    <td className={`${tableClass.td} whitespace-nowrap`}>{formatDate(m.acquisition_date)}</td>
                    <td className={`${tableClass.td} whitespace-nowrap`}>
                      {due && days !== null ? (
                        <span className={days < 0 ? "font-medium text-red-600" : days <= warnDays.maintenance ? "font-medium text-amber-700" : ""}>
                          {formatDate(due)}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-xs text-slate-500">
        {machines.length} machine{machines.length === 1 ? "" : "s"}
      </p>
    </div>
  );
}
