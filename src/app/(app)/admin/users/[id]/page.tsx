import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SubmitButton } from "@/components/form-controls";
import { Badge, Card, PageHeader, tableClass } from "@/components/ui";
import { displayName, requireAdmin } from "@/lib/auth";
import { trainingSectionLabel, trainingSections } from "@/lib/config";
import { formatDate, formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { moduleStateLabel, moduleStateTone, moduleStatus } from "@/lib/training";
import type {
  Chemical,
  ChemicalAuthorization,
  ChemicalWorkRecord,
  Machine,
  MachineAuthorization,
  Profile,
  QuizAttempt,
  TrainingCompletion,
  TrainingModule,
  TrainingPart,
  TrainingProgress,
} from "@/lib/types";
import { isUuid, unwrap } from "@/lib/utils";
import { revokeChemicalAccess, revokeMachineAccess, unassignTraining } from "../../access-actions";
import { deleteUser, setActive } from "../../actions";
import { deleteConfirm } from "../../delete-confirm";
import { type AccessOption, GrantAccessForm } from "../../grant-access-form";
import { BookingList } from "../../../realizelab/bookings/booking-list";
import { bookingWithMachineSelect, type BookingRow } from "../../../realizelab/bookings/data";
import { HazardBadges } from "../../../realizelab/chemicals/hazard-badges";
import { withdrawalSelect, type WithdrawalRow } from "../../../realizelab/usage/data";
import { UsageTable } from "../../../realizelab/usage/usage-table";
import { assignmentSelect, type MyAssignment } from "../../../training/data";

export const metadata: Metadata = { title: "User" };

const roleInfo = {
  pending: { label: "No access", tone: "amber" },
  member: { label: "Member", tone: "blue" },
  admin: { label: "Admin", tone: "green" },
} as const;

type MachineRow = Pick<Machine, "id" | "name" | "category" | "status" | "required_module_id">;
type AuthorizationRow = MachineAuthorization & {
  machine: MachineRow | null;
  granter: Pick<Profile, "full_name" | "email"> | null;
};
type ChemicalRow = Pick<Chemical, "id" | "name" | "category" | "status" | "hazards">;
type ChemicalAccessRow = ChemicalAuthorization & {
  chemical: ChemicalRow | null;
  granter: Pick<Profile, "full_name" | "email"> | null;
};
type WorkRow = ChemicalWorkRecord & { chemical: Pick<Chemical, "id" | "name" | "hazards"> | null };
type AttemptRow = Pick<QuizAttempt, "id" | "score" | "passed" | "created_at"> & {
  part: Pick<TrainingPart, "title" | "module_id"> | null;
};

export default async function UserPage({ params }: PageProps<"/admin/users/[id]">) {
  const me = await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const supabase = await createClient();
  const [person, machines, authorizations, modules, parts, progress, completions, attempts, usage, chemicalWork, bookings, chemicals, chemicalAccess, assignments] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", id).maybeSingle().then(unwrap<Profile | null>),
    supabase
      .from("machines")
      .select("id, name, category, status, required_module_id")
      .order("category")
      .order("name")
      .then(unwrap<MachineRow[]>),
    supabase
      .from("machine_authorizations")
      .select(
        "*, machine:machines(id, name, category, status, required_module_id), granter:profiles!machine_authorizations_granted_by_fkey(full_name, email)",
      )
      .eq("user_id", id)
      .order("granted_at")
      .then(unwrap<AuthorizationRow[]>),
    supabase.from("training_modules").select("*").order("sort_order").order("title").then(unwrap<TrainingModule[]>),
    supabase.from("training_parts").select("id, module_id").then(unwrap<Pick<TrainingPart, "id" | "module_id">[]>),
    supabase.from("training_progress").select("part_id").eq("user_id", id).then(unwrap<Pick<TrainingProgress, "part_id">[]>),
    supabase
      .from("training_completions")
      .select("module_id, completed_at, signed_off_by")
      .eq("user_id", id)
      .then(unwrap<Pick<TrainingCompletion, "module_id" | "completed_at" | "signed_off_by">[]>),
    supabase
      .from("quiz_attempts")
      .select("id, score, passed, created_at, part:training_parts(title, module_id)")
      .eq("user_id", id)
      .order("created_at", { ascending: false })
      .limit(200)
      .then(unwrap<AttemptRow[]>),
    supabase
      .from("withdrawals")
      .select(`${withdrawalSelect}, chemical:chemicals(id, name), filament:filaments(id, name)`)
      .eq("user_id", id)
      .order("taken_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(20)
      .then(unwrap<WithdrawalRow[]>),
    supabase
      .from("chemical_work_records")
      .select("*, chemical:chemicals(id, name, hazards)")
      .eq("user_id", id)
      .order("started_on", { ascending: false })
      .then(unwrap<WorkRow[]>),
    supabase
      .from("machine_bookings")
      .select(bookingWithMachineSelect)
      .eq("user_id", id)
      .order("starts_at", { ascending: false })
      .limit(30)
      .then(unwrap<BookingRow[]>),
    supabase
      .from("chemicals")
      .select("id, name, category, status, hazards")
      .not("status", "in", "(forbidden,disposed)")
      .order("category")
      .order("name")
      .then(unwrap<ChemicalRow[]>),
    supabase
      .from("chemical_authorizations")
      .select(
        "*, chemical:chemicals(id, name, category, status, hazards), granter:profiles!chemical_authorizations_granted_by_fkey(full_name, email)",
      )
      .eq("user_id", id)
      .order("granted_at")
      .then(unwrap<ChemicalAccessRow[]>),
    supabase.from("training_assignments").select(assignmentSelect).eq("user_id", id).then(unwrap<MyAssignment[]>),
  ]);
  if (!person) notFound();

  const moduleById = new Map(modules.map((m) => [m.id, m]));
  const statusOf = (moduleId: string | null) => {
    const m = moduleId ? moduleById.get(moduleId) : undefined;
    return m ? { module: m, status: moduleStatus(m, parts, progress, completions) } : null;
  };
  const trainingMissing = (machine: MachineRow) => {
    const t = statusOf(machine.required_module_id);
    return t !== null && t.status.state !== "completed";
  };

  const granted = new Set(authorizations.map((a) => a.machine_id));
  const machineOptions: AccessOption[] = machines
    .filter((m) => !granted.has(m.id) && m.status !== "retired")
    .map((m) => ({
      value: m.id,
      label: m.name,
      hint: trainingMissing(m) ? "Required training not done" : undefined,
      group: m.category ?? "Other",
    }));

  const allowedChemicals = new Set(chemicalAccess.map((a) => a.chemical_id));
  const chemicalOptions: AccessOption[] = chemicals
    .filter((c) => !allowedChemicals.has(c.id))
    .map((c) => ({ value: c.id, label: c.name, group: c.category ?? "Other" }));
  const sortedChemicalAccess = [...chemicalAccess].sort((a, b) => (a.chemical?.name ?? "").localeCompare(b.chemical?.name ?? ""));

  const assignmentByModule = new Map(assignments.map((a) => [a.module_id, a]));
  const sectionOrder = (m: TrainingModule) => trainingSections.findIndex((s) => s.value === m.section);
  const bySection = [...modules].sort((a, b) => sectionOrder(a) - sectionOrder(b));
  const shownModules = bySection.filter(
    (m) => m.is_published || assignmentByModule.has(m.id) || completions.some((c) => c.module_id === m.id),
  );
  const trainingOptions: AccessOption[] = bySection
    .filter((m) => !assignmentByModule.has(m.id))
    .map((m) => ({
      value: m.id,
      label: m.title,
      group: trainingSectionLabel(m.section),
      hint: !m.is_published
        ? "Draft: not visible until published"
        : moduleStatus(m, parts, progress, completions).state === "completed"
          ? "Already completed"
          : undefined,
    }));

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: "/admin", label: "Users" }}
        title={displayName(person)}
        badge={
          person.left_at ? (
            <Badge>Inactive</Badge>
          ) : (
            <Badge tone={roleInfo[person.role].tone}>{roleInfo[person.role].label}</Badge>
          )
        }
        description={
          `${person.email} · registered ${formatDate(person.created_at)}` +
          (person.left_at ? ` · left ${formatDate(person.left_at)}` : "")
        }
        actions={
          person.id !== me.id && (
            <>
              {person.role !== "pending" && (
                <form action={setActive.bind(null, person.id, Boolean(person.left_at))}>
                  <SubmitButton
                    variant="secondary"
                    confirm={
                      person.left_at
                        ? `Make ${displayName(person)} active again? They get their ${roleInfo[person.role].label.toLowerCase()} access back.`
                        : `Set ${displayName(person)} inactive? They lose access to the site, but their records are kept. Bookings they have not started yet are removed.`
                    }
                  >
                    {person.left_at ? "Reactivate" : "Set inactive"}
                  </SubmitButton>
                </form>
              )}
              <form action={deleteUser.bind(null, person.id)}>
                <SubmitButton
                  variant="danger"
                  pendingText="Deleting…"
                  confirm={deleteConfirm(person, person.role !== "pending" && !person.left_at)}
                >
                  Delete
                </SubmitButton>
              </form>
            </>
          )
        }
      />
      {person.left_at && (
        <p className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
          {displayName(person)} left on {formatDate(person.left_at)} and no longer has access to the site. Their records below
          are kept.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
      <Card title={`Machine access (${authorizations.length})`}>
        <div className="space-y-4">
          {authorizations.length === 0 ? (
            <p className="text-sm text-slate-500">{displayName(person)} has no access to any machine yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {authorizations.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {a.machine ? (
                        <Link href={`/realizelab/machines/${a.machine.id}`} className="font-medium text-indigo-700 hover:underline">
                          {a.machine.name}
                        </Link>
                      ) : (
                        <span className="font-medium">Deleted machine</span>
                      )}
                      {a.machine?.category && <span className="text-xs text-slate-500">{a.machine.category}</span>}
                      {a.machine && trainingMissing(a.machine) && <Badge tone="amber">Required training not valid</Badge>}
                    </div>
                    <p className="text-xs text-slate-500">
                      Since {formatDate(a.granted_at)}
                      {a.granter && ` · by ${displayName(a.granter)}`}
                      {a.note && ` · ${a.note}`}
                    </p>
                  </div>
                  <form action={revokeMachineAccess.bind(null, a.id)}>
                    <SubmitButton
                      variant="dangerGhost"
                      className="!px-2 !py-1 text-xs"
                      confirm={`Remove ${displayName(person)}'s access to ${a.machine?.name ?? "this machine"}?`}
                    >
                      Remove
                    </SubmitButton>
                  </form>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-slate-100 pt-4">
            <h3 className="mb-2 text-sm font-medium text-slate-700">Give access to machines</h3>
            <GrantAccessForm
              fixed={{ name: "user_id", value: person.id }}
              selectName="machine_id"
              noun={{ one: "machine", many: "machines" }}
              options={machineOptions}
            />
          </div>
        </div>
      </Card>

      <Card title={`Chemical access (${chemicalAccess.length})`}>
        <div className="space-y-4">
          {sortedChemicalAccess.length === 0 ? (
            <p className="text-sm text-slate-500">{displayName(person)} has not been allowed to use any chemical yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {sortedChemicalAccess.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {a.chemical ? (
                        <Link href={`/realizelab/chemicals/${a.chemical.id}`} className="font-medium text-indigo-700 hover:underline">
                          {a.chemical.name}
                        </Link>
                      ) : (
                        <span className="font-medium">Deleted chemical</span>
                      )}
                      {a.chemical?.status === "forbidden" && <Badge tone="red">Now forbidden</Badge>}
                    </div>
                    {a.chemical && a.chemical.hazards.length > 0 && (
                      <div className="mt-1">
                        <HazardBadges values={a.chemical.hazards} />
                      </div>
                    )}
                    <p className="text-xs text-slate-500">
                      Since {formatDate(a.granted_at)}
                      {a.granter && ` · by ${displayName(a.granter)}`}
                      {a.note && ` · ${a.note}`}
                    </p>
                  </div>
                  <form action={revokeChemicalAccess.bind(null, a.id)}>
                    <SubmitButton
                      variant="dangerGhost"
                      className="!px-2 !py-1 text-xs"
                      confirm={`Remove ${displayName(person)}'s access to ${a.chemical?.name ?? "this chemical"}?`}
                    >
                      Remove
                    </SubmitButton>
                  </form>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-slate-100 pt-4">
            <h3 className="mb-2 text-sm font-medium text-slate-700">Allow chemicals</h3>
            <GrantAccessForm
              kind="chemical"
              fixed={{ name: "user_id", value: person.id }}
              selectName="chemical_id"
              noun={{ one: "chemical", many: "chemicals" }}
              options={chemicalOptions}
            />
            <p className="mt-2 text-xs text-slate-500">Chemicals that are forbidden in the lab or disposed of are not in the list.</p>
          </div>
        </div>
      </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card title={`Training (${assignments.length} assigned)`} className="lg:col-span-2">
          <div className="space-y-4">
            {shownModules.length === 0 ? (
              <p className="text-sm text-slate-500">No trainings published yet.</p>
            ) : (
              <ul className="space-y-3">
                {shownModules.map((m) => {
                  const status = moduleStatus(m, parts, progress, completions);
                  const signedOff = completions.some((c) => c.module_id === m.id && c.completed_at === status.completedAt && c.signed_off_by);
                  const assignment = assignmentByModule.get(m.id);
                  return (
                    <li key={m.id}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link href={`/training/manage/${m.id}`} className="text-sm font-medium text-slate-800 hover:text-indigo-700">
                            {m.title}
                          </Link>
                          <span className="ml-2 text-xs text-slate-500">{trainingSectionLabel(m.section)}</span>
                        </div>
                        <div className="flex shrink-0 flex-wrap justify-end gap-1">
                          {assignment && <Badge tone={status.state === "completed" ? "gray" : "amber"}>Assigned</Badge>}
                          <Badge tone={moduleStateTone[status.state]}>
                            {moduleStateLabel[status.state]}
                            {status.state === "in_progress" && ` ${status.done}/${status.total}`}
                          </Badge>
                        </div>
                      </div>
                      {status.completedAt && (
                        <p className="text-xs text-slate-500">
                          Completed {formatDate(status.completedAt)}
                          {signedOff && " (signed off by an admin)"}
                          {status.validUntil && ` · valid until ${formatDate(status.validUntil)}`}
                        </p>
                      )}
                      {assignment && (
                        <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                          <span>
                            Assigned {formatDate(assignment.assigned_at)}
                            {assignment.assigner && ` by ${displayName(assignment.assigner)}`}
                            {assignment.note && ` · ${assignment.note}`}
                          </span>
                          <form action={unassignTraining.bind(null, assignment.id)}>
                            <SubmitButton
                              variant="dangerGhost"
                              className="!px-1.5 !py-0.5 text-xs"
                              confirm={`Remove “${m.title}” from ${displayName(person)}'s assigned trainings? Their progress is kept.`}
                            >
                              Remove
                            </SubmitButton>
                          </form>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="border-t border-slate-100 pt-4">
              <h3 className="mb-2 text-sm font-medium text-slate-700">Assign trainings</h3>
              <GrantAccessForm
                kind="training"
                fixed={{ name: "user_id", value: person.id }}
                selectName="module_id"
                noun={{ one: "training", many: "trainings" }}
                options={trainingOptions}
              />
              <p className="mt-2 text-xs text-slate-500">They see assigned trainings at the top of their Trainings page.</p>
            </div>
          </div>
        </Card>

        <Card title={`Test results (${attempts.length})`} className="lg:col-span-3">
          {attempts.length === 0 ? (
            <p className="text-sm text-slate-500">No quizzes taken yet.</p>
          ) : (
            <div className="-mx-5 -mb-5 overflow-x-auto">
              <table className={tableClass.table}>
                <thead>
                  <tr>
                    <th className={tableClass.th}>When</th>
                    <th className={tableClass.th}>Training · part</th>
                    <th className={`${tableClass.th} text-right`}>Score</th>
                    <th className={tableClass.th}>Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {attempts.map((a) => (
                    <tr key={a.id} className={tableClass.row}>
                      <td className={`${tableClass.td} whitespace-nowrap`}>{formatDateTime(a.created_at)}</td>
                      <td className={tableClass.td}>
                        <div className="text-slate-800">{a.part?.title ?? "Deleted part"}</div>
                        {a.part && <div className="text-xs text-slate-500">{moduleById.get(a.part.module_id)?.title}</div>}
                      </td>
                      <td className={`${tableClass.td} text-right font-medium`}>{a.score}%</td>
                      <td className={tableClass.td}>
                        <Badge tone={a.passed ? "green" : "red"}>{a.passed ? "Passed" : "Failed"}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <Card title={`Chemicals worked with (${new Set(chemicalWork.map((w) => w.chemical_id)).size})`}>
        {chemicalWork.length === 0 ? (
          <p className="text-sm text-slate-500">No periods of work with chemicals recorded yet.</p>
        ) : (
          <div className="-mx-5 -mb-5 overflow-x-auto">
            <table className={tableClass.table}>
              <thead>
                <tr>
                  <th className={tableClass.th}>Chemical</th>
                  <th className={tableClass.th}>Period</th>
                  <th className={tableClass.th}>Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {chemicalWork.map((w) => (
                  <tr key={w.id} className={tableClass.row}>
                    <td className={tableClass.td}>
                      {w.chemical ? (
                        <>
                          <Link href={`/realizelab/chemicals/${w.chemical.id}`} className="font-medium text-indigo-700 hover:underline">
                            {w.chemical.name}
                          </Link>
                          {w.chemical.hazards.length > 0 && (
                            <div className="mt-1">
                              <HazardBadges values={w.chemical.hazards} />
                            </div>
                          )}
                        </>
                      ) : (
                        "Deleted chemical"
                      )}
                    </td>
                    <td className={`${tableClass.td} whitespace-nowrap`}>
                      {formatDate(w.started_on)} – {w.ended_on ? formatDate(w.ended_on) : <Badge tone="blue">Ongoing</Badge>}
                    </td>
                    <td className={`${tableClass.td} whitespace-pre-line text-slate-700`}>{w.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card
        title={`Machine bookings (${bookings.length === 30 ? "last 30" : bookings.length})`}
        actions={
          <Link href="/realizelab/bookings" className="text-sm text-indigo-600 hover:underline">
            Week view
          </Link>
        }
      >
        <BookingList
          rows={bookings}
          me={me}
          now={new Date().getTime()}
          showMachine
          empty={`${displayName(person)} has not booked any machine yet.`}
        />
      </Card>

      <Card
        title="Recent material taken from stock"
        actions={
          <Link href="/realizelab/usage" className="text-sm text-indigo-600 hover:underline">
            Usage log
          </Link>
        }
      >
        <UsageTable rows={usage} me={me} returnTo={`/admin/users/${person.id}`} showItem />
      </Card>
    </div>
  );
}
