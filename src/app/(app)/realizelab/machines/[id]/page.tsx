import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SubmitButton } from "@/components/form-controls";
import { Markdown } from "@/components/markdown";
import { Badge, ButtonLink, Card, DetailList, ExternalLink, PageHeader } from "@/components/ui";
import { displayName, hasAccess, requireMember } from "@/lib/auth";
import { machineStatuses, maintenanceKinds, optionLabel, optionTone } from "@/lib/config";
import { daysUntil, formatDate, formatMoney, relativeDays, today } from "@/lib/format";
import { nextMaintenanceDue } from "@/lib/lab";
import { createClient } from "@/lib/supabase/server";
import { moduleStateLabel, moduleStateTone, moduleStatus } from "@/lib/training";
import type {
  MachineAuthorization,
  MaintenanceLog,
  Machine,
  Profile,
  TrainingCompletion,
  TrainingModule,
  TrainingPart,
  TrainingProgress,
} from "@/lib/types";
import { isUuid, unwrap } from "@/lib/utils";
import { deleteMachine, deleteMaintenanceLog } from "../actions";
import { revokeMachineAccess } from "../../../admin/access-actions";
import { type AccessOption, GrantAccessForm } from "../../../admin/grant-access-form";
import { BookingForm } from "../../bookings/booking-form";
import { BookingList } from "../../bookings/booking-list";
import { bookingSelect, type BookingRow, unbookableStatuses } from "../../bookings/data";
import { MaintenanceForm } from "./maintenance-form";

export const metadata: Metadata = { title: "Machine" };

export default async function MachinePage({ params }: PageProps<"/realizelab/machines/[id]">) {
  const profile = await requireMember();
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const supabase = await createClient();
  const nowDate = new Date();
  const nowIso = nowDate.toISOString();
  const [machine, logs, people, access, bookings, bookingHistory] = await Promise.all([
    supabase.from("machines").select("*").eq("id", id).maybeSingle().then(unwrap<Machine | null>),
    supabase
      .from("maintenance_logs")
      .select("*")
      .eq("machine_id", id)
      .order("performed_on", { ascending: false })
      .order("created_at", { ascending: false })
      .then(unwrap<MaintenanceLog[]>),
    supabase.from("profiles").select("id, full_name, email, role, left_at").then(unwrap<Pick<Profile, "id" | "full_name" | "email" | "role" | "left_at">[]>),
    supabase
      .from("machine_authorizations")
      .select("*")
      .eq("machine_id", id)
      .order("granted_at")
      .then(unwrap<MachineAuthorization[]>),
    supabase
      .from("machine_bookings")
      .select(bookingSelect)
      .eq("machine_id", id)
      .is("cancelled_at", null)
      .gt("ends_at", nowIso)
      .order("starts_at")
      .limit(30)
      .then(unwrap<BookingRow[]>),
    supabase
      .from("machine_bookings")
      .select(bookingSelect)
      .eq("machine_id", id)
      .or(`ends_at.lte."${nowIso}",cancelled_at.not.is.null`)
      .order("starts_at", { ascending: false })
      .limit(20)
      .then(unwrap<BookingRow[]>),
  ]);
  if (!machine) notFound();

  const isAdmin = profile.role === "admin";
  const peopleById = new Map(people.map((p) => [p.id, p]));
  const due = nextMaintenanceDue(logs);
  const totalMaintenanceCost = logs.reduce((sum, log) => sum + Number(log.cost ?? 0), 0);
  const training = machine.required_module_id ? await loadTraining(machine.required_module_id, profile.id) : null;
  const myAccess = access.some((a) => a.user_id === profile.id);
  const authorizedPeople = access
    .map((a) => ({ access: a, person: peopleById.get(a.user_id) }))
    // People who left keep their access records (see their user page), but no longer use the machine.
    .filter(({ person }) => !person?.left_at)
    .sort((a, b) => displayName(a.person).localeCompare(displayName(b.person)));
  const mayBook = isAdmin ? machine.status !== "retired" : myAccess && !unbookableStatuses.includes(machine.status);
  const bookingPeople = isAdmin
    ? people
        .filter(hasAccess)
        .map((p) => ({ id: p.id, name: displayName(p) }))
        .sort((a, b) => a.name.localeCompare(b.name))
    : undefined;
  const accessOptions = isAdmin ? await personOptions(machine, people, new Set(access.map((a) => a.user_id))) : [];

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: "/realizelab/machines", label: "Machines" }}
        title={machine.name}
        badge={<Badge tone={optionTone(machineStatuses, machine.status)}>{optionLabel(machineStatuses, machine.status)}</Badge>}
        description={[machine.category, [machine.manufacturer, machine.model].filter(Boolean).join(" ")].filter(Boolean).join(" · ")}
        actions={
          isAdmin && (
            <>
              <ButtonLink href={`/realizelab/machines/${machine.id}/edit`} variant="secondary">
                Edit
              </ButtonLink>
              <form action={deleteMachine.bind(null, machine.id)}>
                <SubmitButton variant="dangerGhost" confirm={`Delete “${machine.name}” and its whole maintenance history?`}>
                  Delete
                </SubmitButton>
              </form>
            </>
          )
        }
      />

      <div
        className={`rounded-lg border px-4 py-3 text-sm ${myAccess ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-amber-200 bg-amber-50 text-amber-900"}`}
      >
        {myAccess ? (
          <strong>✓ You have been given access to this machine.</strong>
        ) : (
          <>
            <strong>You have not been given access to this machine yet.</strong> Ask an admin
            {machine.required_module_id ? " after completing the required training." : "."}
          </>
        )}
      </div>

      {training && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${
            training.status.state === "completed" ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"
          }`}
        >
          <span>
            <strong>Required training:</strong>{" "}
            <Link href={`/training/${training.module.id}`} className="text-indigo-700 hover:underline">
              {training.module.title}
            </Link>
          </span>
          <Badge tone={moduleStateTone[training.status.state]}>
            You: {moduleStateLabel[training.status.state]}
            {training.status.state === "completed" && training.status.validUntil && ` (until ${formatDate(training.status.validUntil)})`}
          </Badge>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Details" className="lg:col-span-2">
          <DetailList
            items={[
              ["Serial number", machine.serial_number && <span className="font-mono">{machine.serial_number}</span>],
              ["Location", machine.location],
              ["Manufacturer", machine.manufacturer],
              ["Model", machine.model],
              ["Acquisition date", machine.acquisition_date && formatDate(machine.acquisition_date)],
              ["Cost", machine.cost !== null && formatMoney(machine.cost)],
              ["Vendor / supplier", machine.vendor],
              ["Funding source", machine.funding_source],
              [
                "Warranty until",
                machine.warranty_until && (
                  <>
                    {formatDate(machine.warranty_until)}
                    {daysUntil(machine.warranty_until) < 0 && <span className="text-slate-500"> (expired)</span>}
                  </>
                ),
              ],
              ["Manual / documentation", machine.manual_url && <ExternalLink href={machine.manual_url}>Open</ExternalLink>],
              ...machine.custom_fields.map((f): [string, string] => [f.key, f.value]),
            ]}
          />
          {machine.notes && (
            <div className="mt-6 border-t border-slate-100 pt-4">
              <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">Notes</h3>
              <Markdown>{machine.notes}</Markdown>
            </div>
          )}
        </Card>

        <Card title="Maintenance summary">
          <DetailList
            items={[
              [
                "Next maintenance",
                due && (
                  <span className={daysUntil(due) < 0 ? "font-medium text-red-600" : undefined}>
                    {formatDate(due)} ({relativeDays(daysUntil(due))})
                  </span>
                ),
              ],
              ["Last entry", logs[0] && `${formatDate(logs[0].performed_on)} · ${optionLabel(maintenanceKinds, logs[0].kind)}`],
              ["Entries", String(logs.length)],
              ["Total maintenance cost", totalMaintenanceCost > 0 && formatMoney(totalMaintenanceCost)],
            ]}
          />
        </Card>
      </div>

      <Card
        title="Bookings"
        actions={
          <Link href="/realizelab/bookings" className="text-sm text-indigo-600 hover:underline">
            Week view
          </Link>
        }
      >
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <h3 className="mb-1 text-sm font-medium text-slate-700">Coming up</h3>
            <BookingList
              rows={bookings}
              me={profile}
              now={nowDate.getTime()}
              showPerson
              empty="No upcoming bookings: the machine is free."
            />
            <details className="mt-4 border-t border-slate-100 pt-3">
              <summary className="cursor-pointer text-sm font-medium text-slate-700">
                History: past and cancelled bookings ({bookingHistory.length === 20 ? "last 20" : bookingHistory.length})
              </summary>
              <div className="mt-1">
                <BookingList rows={bookingHistory} me={profile} now={nowDate.getTime()} showPerson empty="No past bookings yet." />
              </div>
            </details>
          </div>
          <div className="lg:col-span-2 lg:border-l lg:border-slate-100 lg:pl-6">
            <h3 className="mb-2 text-sm font-medium text-slate-700">Book this machine</h3>
            {mayBook ? (
              <BookingForm fixedMachineId={machine.id} people={bookingPeople} currentUserId={profile.id} today={today()} />
            ) : (
              <p className="text-sm text-slate-500">
                {machine.status === "retired" || (myAccess && unbookableStatuses.includes(machine.status))
                  ? `This machine is ${optionLabel(machineStatuses, machine.status).toLowerCase()} and cannot be booked.`
                  : "Only people who have been given access to this machine can book it."}
              </p>
            )}
          </div>
        </div>
      </Card>

      <Card title={`Who may use this machine (${authorizedPeople.length})`}>
        <div className="space-y-4">
          {authorizedPeople.length === 0 ? (
            <p className="text-sm text-slate-500">No one has been given access yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {authorizedPeople.map(({ access: a, person }) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                  <div className="min-w-0 text-sm">
                    {isAdmin ? (
                      <Link href={`/admin/users/${a.user_id}`} className="font-medium text-indigo-700 hover:underline">
                        {displayName(person)}
                      </Link>
                    ) : (
                      <span className="font-medium text-slate-800">{displayName(person)}</span>
                    )}
                    <span className="text-xs text-slate-500">
                      {" "}
                      · since {formatDate(a.granted_at)}
                      {a.note && ` · ${a.note}`}
                    </span>
                  </div>
                  {isAdmin && (
                    <form action={revokeMachineAccess.bind(null, a.id)}>
                      <SubmitButton
                        variant="dangerGhost"
                        className="!px-2 !py-1 text-xs"
                        confirm={`Remove ${displayName(person)}'s access to ${machine.name}?`}
                      >
                        Remove
                      </SubmitButton>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}
          {isAdmin && (
            <div className="border-t border-slate-100 pt-4">
              <h3 className="mb-2 text-sm font-medium text-slate-700">Give people access</h3>
              <GrantAccessForm
                fixed={{ name: "machine_id", value: machine.id }}
                selectName="user_id"
                noun={{ one: "person", many: "people" }}
                options={accessOptions}
              />
            </div>
          )}
        </div>
      </Card>

      <Card title="Add maintenance entry">
        <MaintenanceForm machineId={machine.id} defaultPerformer={displayName(profile)} today={today()} />
      </Card>

      <Card title={`Maintenance history (${logs.length})`} bodyClassName="p-0">
        {logs.length === 0 ? (
          <p className="p-5 text-sm text-slate-500">No entries yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {logs.map((log) => {
              const canDelete = isAdmin || log.created_by === profile.id;
              const author = log.created_by ? peopleById.get(log.created_by) : null;
              return (
                <li key={log.id} className="flex gap-4 px-5 py-4">
                  <div className="w-28 shrink-0 text-sm font-medium text-slate-700">{formatDate(log.performed_on)}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={optionTone(maintenanceKinds, log.kind)}>{optionLabel(maintenanceKinds, log.kind)}</Badge>
                      {log.cost !== null && <span className="text-xs text-slate-500">{formatMoney(log.cost)}</span>}
                      {log.next_due && <span className="text-xs text-slate-500">Next due {formatDate(log.next_due)}</span>}
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-slate-800">{log.description}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {log.performed_by ? `Done by ${log.performed_by}` : null}
                      {log.performed_by && author ? " · " : null}
                      {author ? `logged by ${displayName(author)}` : null}
                    </p>
                  </div>
                  {canDelete && (
                    <form action={deleteMaintenanceLog.bind(null, log.id, machine.id)}>
                      <SubmitButton variant="ghost" className="!px-2 !py-1 text-xs" confirm="Delete this maintenance entry?">
                        Delete
                      </SubmitButton>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}

/** Approved people without access yet, for the admin dropdown; flags those without valid required training. */
async function personOptions(
  machine: Machine,
  people: Pick<Profile, "id" | "full_name" | "email" | "role" | "left_at">[],
  alreadyGranted: Set<string>,
): Promise<AccessOption[]> {
  let hasValidTraining: (userId: string) => boolean = () => true;
  if (machine.required_module_id) {
    const supabase = await createClient();
    const [module, completions] = await Promise.all([
      supabase.from("training_modules").select("*").eq("id", machine.required_module_id).maybeSingle().then(unwrap<TrainingModule | null>),
      supabase
        .from("training_completions")
        .select("user_id, module_id, completed_at")
        .eq("module_id", machine.required_module_id)
        .then(unwrap<Pick<TrainingCompletion, "user_id" | "module_id" | "completed_at">[]>),
    ]);
    if (module) {
      hasValidTraining = (userId) =>
        moduleStatus(module, [], [], completions.filter((c) => c.user_id === userId)).state === "completed";
    }
  }
  return people
    .filter((p) => hasAccess(p) && !alreadyGranted.has(p.id))
    .sort((a, b) => displayName(a).localeCompare(displayName(b)))
    .map((p) => ({ value: p.id, label: displayName(p), hint: hasValidTraining(p.id) ? undefined : "Required training not done" }));
}

async function loadTraining(moduleId: string, userId: string) {
  const supabase = await createClient();
  const [module, parts, progress, completions] = await Promise.all([
    supabase.from("training_modules").select("*").eq("id", moduleId).maybeSingle().then(unwrap<TrainingModule | null>),
    supabase.from("training_parts").select("id, module_id").eq("module_id", moduleId).then(unwrap<TrainingPart[]>),
    supabase.from("training_progress").select("part_id").eq("user_id", userId).then(unwrap<TrainingProgress[]>),
    supabase
      .from("training_completions")
      .select("module_id, completed_at")
      .eq("user_id", userId)
      .eq("module_id", moduleId)
      .then(unwrap<TrainingCompletion[]>),
  ]);
  if (!module) return null; // unpublished modules are hidden from members
  return { module, status: moduleStatus(module, parts, progress, completions) };
}
