import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, PageHeader, ProgressBar } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { machineStatuses, nonStockChemicalStatuses, site, warnDays } from "@/lib/config";
import { daysUntil, formatDate, relativeDays } from "@/lib/format";
import { nextMaintenanceDue } from "@/lib/lab";
import { createClient } from "@/lib/supabase/server";
import { moduleStateLabel, moduleStateTone, moduleStatus } from "@/lib/training";
import type { Chemical, Filament, MaintenanceLog, Machine, TrainingCompletion, TrainingModule, TrainingPart, TrainingProgress } from "@/lib/types";
import { unwrap } from "@/lib/utils";
import { formatWeight, totalWeight } from "./filaments/stock";

type FilamentRow = Pick<Filament, "status" | "quantity" | "spool_weight_g">;

const spoolCount = (rows: FilamentRow[]) => rows.reduce((sum, f) => sum + (f.quantity ?? 0), 0);

export const metadata: Metadata = { title: site.labName };

type MachineRow = Pick<Machine, "id" | "name" | "status"> & {
  maintenance_logs: Pick<MaintenanceLog, "performed_on" | "next_due" | "created_at">[];
};

export default async function RealizeLabOverview() {
  const profile = await requireMember();
  const supabase = await createClient();

  const [machines, chemicals, filaments, modules, parts, progress, completions] = await Promise.all([
    supabase.from("machines").select("id, name, status, maintenance_logs(performed_on, next_due, created_at)").order("name").then(unwrap<MachineRow[]>),
    supabase.from("chemicals").select("id, name, status, expires_on, sds_path, sds_url, intended_use").order("name").then(unwrap<Chemical[]>),
    supabase.from("filaments").select("status, quantity, spool_weight_g").then(unwrap<FilamentRow[]>),
    supabase.from("training_modules").select("*").eq("is_published", true).order("sort_order").order("title").then(unwrap<TrainingModule[]>),
    supabase.from("training_parts").select("id, module_id").then(unwrap<TrainingPart[]>),
    supabase.from("training_progress").select("part_id").eq("user_id", profile.id).then(unwrap<TrainingProgress[]>),
    supabase.from("training_completions").select("module_id, completed_at").eq("user_id", profile.id).then(unwrap<TrainingCompletion[]>),
  ]);

  const statusCounts = machineStatuses.map((s) => ({ ...s, count: machines.filter((m) => m.status === s.value).length }));

  const maintenanceDue = machines
    .filter((m) => m.status !== "retired")
    .map((m) => ({ machine: m, due: nextMaintenanceDue(m.maintenance_logs) }))
    .filter((x): x is { machine: MachineRow; due: string } => x.due !== null && daysUntil(x.due) <= warnDays.maintenance)
    .sort((a, b) => a.due.localeCompare(b.due));

  const activeChemicals = chemicals.filter((c) => !nonStockChemicalStatuses.includes(c.status));
  const expiring = activeChemicals
    .filter((c): c is Chemical & { expires_on: string } => c.expires_on !== null && daysUntil(c.expires_on) <= warnDays.chemicalExpiry)
    .sort((a, b) => a.expires_on.localeCompare(b.expires_on));
  const missingSds = activeChemicals.filter((c) => !c.sds_path && !c.sds_url);
  const missingUse = activeChemicals.filter((c) => !c.intended_use);

  const filamentInStock = filaments.filter((f) => f.status === "in_stock" || f.status === "low");
  const filamentOrdered = filaments.filter((f) => f.status === "ordered");
  const filamentGrams = filamentInStock.reduce((sum, f) => sum + (totalWeight(f) ?? 0), 0);
  const spoolsOnOrder = spoolCount(filamentOrdered);

  const trainings = modules.map((m) => ({ module: m, status: moduleStatus(m, parts, progress, completions) }));

  return (
    <div className="space-y-6">
      <PageHeader title={site.labName} description={site.labDescription} />

      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
        <Card title="Machines" actions={<Link href="/realizelab/machines" className="text-sm text-indigo-600 hover:underline">View all</Link>}>
          <p className="text-3xl font-semibold">{machines.length}</p>
          <ul className="mt-3 space-y-1 text-sm">
            {statusCounts.map((s) => (
              <li key={s.value} className="flex items-center justify-between">
                <Badge tone={s.tone}>{s.label}</Badge>
                <span className="font-medium text-slate-700">{s.count}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Chemicals" actions={<Link href="/realizelab/chemicals" className="text-sm text-indigo-600 hover:underline">View all</Link>}>
          <p className="text-3xl font-semibold">{activeChemicals.length}</p>
          <p className="text-sm text-slate-500">in the inventory</p>
          {missingSds.length > 0 ? (
            <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
              {missingSds.length} chemical{missingSds.length === 1 ? " has" : "s have"} no safety data sheet.
            </p>
          ) : (
            activeChemicals.length > 0 && <p className="mt-3 text-sm text-emerald-700">All chemicals have a safety data sheet.</p>
          )}
          {missingUse.length > 0 && (
            <p className="mt-2 rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-700">
              {missingUse.length} chemical{missingUse.length === 1 ? " has" : "s have"} no intended use recorded.
            </p>
          )}
        </Card>

        <Card title="Filaments" actions={<Link href="/realizelab/filaments" className="text-sm text-indigo-600 hover:underline">View all</Link>}>
          <p className="text-3xl font-semibold">{spoolCount(filamentInStock)}</p>
          <p className="text-sm text-slate-500">
            spool{spoolCount(filamentInStock) === 1 ? "" : "s"} in stock{filamentGrams > 0 && ` (${formatWeight(filamentGrams)})`}
          </p>
          {spoolsOnOrder > 0 && (
            <p className="mt-3 rounded-md bg-sky-50 px-3 py-2 text-sm text-sky-900">
              {spoolsOnOrder} spool{spoolsOnOrder === 1 ? "" : "s"} on order ({filamentOrdered.length} product{filamentOrdered.length === 1 ? "" : "s"}).
            </p>
          )}
        </Card>

        <Card title="Your training" actions={<Link href="/realizelab/training" className="text-sm text-indigo-600 hover:underline">Open</Link>}>
          {trainings.length === 0 ? (
            <p className="text-sm text-slate-500">No trainings published yet.</p>
          ) : (
            <ul className="space-y-3">
              {trainings.map(({ module, status }) => (
                <li key={module.id}>
                  <div className="flex items-start justify-between gap-2">
                    <Link href={`/realizelab/training/${module.id}`} className="text-sm font-medium text-slate-800 hover:text-indigo-700">
                      {module.title}
                    </Link>
                    <Badge tone={moduleStateTone[status.state]}>{moduleStateLabel[status.state]}</Badge>
                  </div>
                  {status.state === "in_progress" && (
                    <div className="mt-1.5">
                      <ProgressBar value={status.done} total={status.total} />
                    </div>
                  )}
                  {status.state === "completed" && status.validUntil && (
                    <p className="mt-0.5 text-xs text-slate-500">Valid until {formatDate(status.validUntil)}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title={`Maintenance due (next ${warnDays.maintenance} days)`}>
          {maintenanceDue.length === 0 ? (
            <p className="text-sm text-slate-500">Nothing due.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {maintenanceDue.map(({ machine, due }) => {
                const days = daysUntil(due);
                return (
                  <li key={machine.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <Link href={`/realizelab/machines/${machine.id}`} className="font-medium text-slate-800 hover:text-indigo-700">
                      {machine.name}
                    </Link>
                    <Badge tone={days < 0 ? "red" : "amber"}>
                      {formatDate(due)} · {relativeDays(days)}
                    </Badge>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card title={`Chemicals expiring (next ${warnDays.chemicalExpiry} days)`}>
          {expiring.length === 0 ? (
            <p className="text-sm text-slate-500">Nothing expiring.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {expiring.map((c) => {
                const days = daysUntil(c.expires_on);
                return (
                  <li key={c.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <Link href={`/realizelab/chemicals/${c.id}`} className="font-medium text-slate-800 hover:text-indigo-700">
                      {c.name}
                    </Link>
                    <Badge tone={days < 0 ? "red" : "amber"}>
                      {days < 0 ? "Expired" : "Expires"} {formatDate(c.expires_on)}
                    </Badge>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
