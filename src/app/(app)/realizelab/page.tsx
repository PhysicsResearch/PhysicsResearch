import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { CollapsibleCard } from "@/components/collapsible-card";
import { Badge, Card, PageHeader, ProgressBar } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { chemicalStatuses, machineStatuses, nonStockChemicalStatuses, optionLabel, optionTone, site, warnDays } from "@/lib/config";
import { daysUntil, formatDate, relativeDays, today } from "@/lib/format";
import { nextMaintenanceDue } from "@/lib/lab";
import { openSectionCookie } from "@/lib/sections";
import { createClient } from "@/lib/supabase/server";
import { moduleStateLabel, moduleStateTone, moduleStatus } from "@/lib/training";
import type {
  Chemical,
  Filament,
  MachineBooking,
  MaintenanceLog,
  Machine,
  TrainingCompletion,
  TrainingModule,
  TrainingPart,
  TrainingProgress,
} from "@/lib/types";
import { unwrap } from "@/lib/utils";
import { bookingPeriod, unbookableStatuses } from "./bookings/data";
import { HazardBadges } from "./chemicals/hazard-badges";
import { formatWeight, totalWeight } from "./filaments/stock";

type FilamentRow = Pick<Filament, "status" | "quantity" | "spool_weight_g">;

const spoolCount = (rows: FilamentRow[]) => rows.reduce((sum, f) => sum + (f.quantity ?? 0), 0);

export const metadata: Metadata = { title: site.labName };

type MyMachine = { id: string; machine: Pick<Machine, "id" | "name" | "category" | "status" | "required_module_id"> | null };
type MyChemical = {
  id: string;
  note: string | null;
  chemical: Pick<Chemical, "id" | "name" | "category" | "status" | "hazards" | "location"> | null;
};
type MyBooking = Pick<MachineBooking, "machine_id" | "starts_at" | "ends_at">;

type MachineRow = Pick<Machine, "id" | "name" | "status"> & {
  maintenance_logs: Pick<MaintenanceLog, "performed_on" | "next_due" | "created_at">[];
};

export default async function RealizeLabOverview() {
  const profile = await requireMember();
  const supabase = await createClient();

  const isAdmin = profile.role === "admin";
  const nowIso = new Date().toISOString();
  const [machines, chemicals, filaments, modules, parts, progress, completions, myMachineRows, myChemicalRows, myBookings] = await Promise.all([
    supabase.from("machines").select("id, name, status, maintenance_logs(performed_on, next_due, created_at)").order("name").then(unwrap<MachineRow[]>),
    supabase.from("chemicals").select("id, name, status, expires_on, sds_path, sds_url, intended_use").order("name").then(unwrap<Chemical[]>),
    supabase.from("filaments").select("status, quantity, spool_weight_g").then(unwrap<FilamentRow[]>),
    supabase.from("training_modules").select("*").eq("is_published", true).order("sort_order").order("title").then(unwrap<TrainingModule[]>),
    supabase.from("training_parts").select("id, module_id").then(unwrap<TrainingPart[]>),
    supabase.from("training_progress").select("part_id").eq("user_id", profile.id).then(unwrap<TrainingProgress[]>),
    supabase.from("training_completions").select("module_id, completed_at").eq("user_id", profile.id).then(unwrap<TrainingCompletion[]>),
    supabase
      .from("machine_authorizations")
      .select("id, machine:machines(id, name, category, status, required_module_id)")
      .eq("user_id", profile.id)
      .then(unwrap<MyMachine[]>),
    supabase
      .from("chemical_authorizations")
      .select("id, note, chemical:chemicals(id, name, category, status, hazards, location)")
      .eq("user_id", profile.id)
      .then(unwrap<MyChemical[]>),
    supabase
      .from("machine_bookings")
      .select("machine_id, starts_at, ends_at")
      .eq("user_id", profile.id)
      .is("cancelled_at", null)
      .gt("ends_at", nowIso)
      .order("starts_at")
      .then(unwrap<MyBooking[]>),
  ]);

  const myMachines = myMachineRows
    .flatMap((a) => (a.machine && a.machine.status !== "retired" ? [a.machine] : []))
    .sort((a, b) => a.name.localeCompare(b.name));
  const myChemicals = myChemicalRows
    .flatMap((a) => (a.chemical && a.chemical.status !== "disposed" ? [{ ...a.chemical, note: a.note }] : []))
    .sort((a, b) => a.name.localeCompare(b.name));
  const nextBooking = (machineId: string) => myBookings.find((b) => b.machine_id === machineId);
  const trainingMissing = (moduleId: string | null) => {
    const m = moduleId ? modules.find((x) => x.id === moduleId) : undefined;
    return m ? moduleStatus(m, parts, progress, completions).state !== "completed" : false;
  };
  const todayStr = today();
  const cookieStore = await cookies();
  const isOpen = (id: string) => cookieStore.get(openSectionCookie(id))?.value === "1";
  const names = (rows: { name: string }[]) => (rows.length === 0 ? "None yet" : rows.map((r) => r.name).join(", "));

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

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <CollapsibleCard
          id="my-machines"
          defaultOpen={isOpen("my-machines")}
          title={`My machines (${myMachines.length})`}
          preview={names(myMachines)}
          actions={
            <Link href="/realizelab/bookings" className="text-sm text-indigo-600 hover:underline">
              Bookings
            </Link>
          }
        >
          {myMachines.length === 0 ? (
            <p className="text-sm text-slate-500">
              {isAdmin
                ? "No machines are assigned to you. As an admin you can still book every machine."
                : "You have not been given access to any machine yet. Complete the required training and ask an admin."}
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {myMachines.map((m) => {
                const next = nextBooking(m.id);
                const canBook = isAdmin || !unbookableStatuses.includes(m.status);
                return (
                  <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/realizelab/machines/${m.id}`} className="text-sm font-medium text-slate-800 hover:text-indigo-700">
                          {m.name}
                        </Link>
                        {m.status !== "operational" && (
                          <Badge tone={optionTone(machineStatuses, m.status)}>{optionLabel(machineStatuses, m.status)}</Badge>
                        )}
                        {trainingMissing(m.required_module_id) && <Badge tone="amber">Training needed</Badge>}
                      </div>
                      <p className="text-xs text-slate-500">
                        {m.category ?? "Machine"}
                        {next && ` · your next booking: ${bookingPeriod(next.starts_at, next.ends_at)}`}
                      </p>
                    </div>
                    {canBook && (
                      <Link
                        href={`/realizelab/bookings?machine=${m.id}&date=${todayStr}#book`}
                        className="text-sm font-medium text-indigo-600 hover:underline"
                      >
                        Book
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CollapsibleCard>

        <CollapsibleCard
          id="my-chemicals"
          defaultOpen={isOpen("my-chemicals")}
          title={`My chemicals (${myChemicals.length})`}
          preview={names(myChemicals)}
          actions={
            <Link href="/realizelab/chemicals" className="text-sm text-indigo-600 hover:underline">
              All chemicals
            </Link>
          }
        >
          {myChemicals.length === 0 ? (
            <p className="text-sm text-slate-500">
              {isAdmin
                ? "No chemicals are assigned to you."
                : "You have not been allowed to use any chemical yet. Ask an admin before you use one."}
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {myChemicals.map((c) => (
                <li key={c.id} className="py-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/realizelab/chemicals/${c.id}`} className="text-sm font-medium text-slate-800 hover:text-indigo-700">
                      {c.name}
                    </Link>
                    {c.status !== "in_stock" && (
                      <Badge tone={optionTone(chemicalStatuses, c.status)}>{optionLabel(chemicalStatuses, c.status)}</Badge>
                    )}
                  </div>
                  {c.hazards.length > 0 && (
                    <div className="mt-1">
                      <HazardBadges values={c.hazards} />
                    </div>
                  )}
                  {(c.location || c.note) && (
                    <p className="mt-0.5 text-xs text-slate-500">{[c.location && `Stored: ${c.location}`, c.note].filter(Boolean).join(" · ")}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CollapsibleCard>
      </div>
      {isAdmin && (
        <p className="-mt-3 text-xs text-slate-500">
          Admins: choose the machines and chemicals of each person on the{" "}
          <Link href="/admin" className="text-indigo-700 hover:underline">
            Users
          </Link>{" "}
          page (click a name).
        </p>
      )}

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
