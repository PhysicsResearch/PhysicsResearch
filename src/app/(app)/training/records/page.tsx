import type { Metadata } from "next";
import Link from "next/link";
import { SubmitButton } from "@/components/form-controls";
import { Badge, EmptyState, PageHeader, tableClass } from "@/components/ui";
import { displayName, requireAdmin } from "@/lib/auth";
import { trainingSectionLabel, trainingSections } from "@/lib/config";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { moduleStateLabel, moduleStateTone, moduleStatus } from "@/lib/training";
import type { Profile, TrainingAssignment, TrainingCompletion, TrainingModule, TrainingPart, TrainingProgress } from "@/lib/types";
import { unwrap } from "@/lib/utils";
import { signOffTraining } from "../manage/actions";

export const metadata: Metadata = { title: "Training records" };

export default async function TrainingRecordsPage() {
  await requireAdmin();
  const supabase = await createClient();

  const [people, rawModules, parts, progress, completions, assignments] = await Promise.all([
    supabase.from("profiles").select("*").neq("role", "pending").is("left_at", null).order("full_name").then(unwrap<Profile[]>),
    supabase.from("training_modules").select("*").eq("is_published", true).order("sort_order").order("title").then(unwrap<TrainingModule[]>),
    supabase.from("training_parts").select("id, module_id").then(unwrap<TrainingPart[]>),
    supabase.from("training_progress").select("user_id, part_id").then(unwrap<TrainingProgress[]>),
    supabase.from("training_completions").select("user_id, module_id, completed_at, signed_off_by").then(unwrap<TrainingCompletion[]>),
    supabase.from("training_assignments").select("user_id, module_id").then(unwrap<Pick<TrainingAssignment, "user_id" | "module_id">[]>),
  ]);
  const sectionOrder = (m: TrainingModule) => trainingSections.findIndex((s) => s.value === m.section);
  const modules = [...rawModules].sort((a, b) => sectionOrder(a) - sectionOrder(b));
  const assigned = new Set(assignments.map((a) => `${a.user_id}:${a.module_id}`));

  return (
    <div>
      <PageHeader
        back={{ href: "/training", label: "Trainings" }}
        title="Training records"
        description="Who completed which training, and until when it is valid. “Sign off” records a completion done in person (for example a practical machine introduction). Click a name to see every test result and the machines the person may use."
      />

      {modules.length === 0 || people.length === 0 ? (
        <EmptyState title="Nothing to show yet.">Records appear once trainings are published and members are approved.</EmptyState>
      ) : (
        <div className={tableClass.wrapper}>
          <table className={tableClass.table}>
            <thead>
              <tr>
                <th className={tableClass.th}>Person</th>
                {modules.map((m) => (
                  <th key={m.id} className={`${tableClass.th} min-w-48 normal-case tracking-normal`}>
                    <span className="block text-[11px] font-normal uppercase tracking-wide text-slate-400">{trainingSectionLabel(m.section)}</span>
                    {m.title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {people.map((person) => {
                const myProgress = progress.filter((p) => p.user_id === person.id);
                const myCompletions = completions.filter((c) => c.user_id === person.id);
                return (
                  <tr key={person.id} className={tableClass.row}>
                    <td className={tableClass.td}>
                      <Link href={`/admin/users/${person.id}`} className="font-medium text-indigo-700 hover:underline">
                        {displayName(person)}
                      </Link>
                      <div className="text-xs text-slate-500">{person.email}</div>
                    </td>
                    {modules.map((m) => {
                      const status = moduleStatus(m, parts, myProgress, myCompletions);
                      return (
                        <td key={m.id} className={tableClass.td}>
                          <Badge tone={moduleStateTone[status.state]}>
                            {moduleStateLabel[status.state]}
                            {status.state === "in_progress" && ` ${status.done}/${status.total}`}
                          </Badge>
                          {assigned.has(`${person.id}:${m.id}`) && (
                            <div className={`mt-1 text-xs font-medium ${status.state === "completed" ? "text-slate-500" : "text-amber-700"}`}>Assigned</div>
                          )}
                          {status.completedAt && (
                            <div className="mt-1 text-xs text-slate-500">
                              {formatDate(status.completedAt)}
                              {status.validUntil && ` → ${formatDate(status.validUntil)}`}
                            </div>
                          )}
                          {status.state !== "completed" && (
                            <form action={signOffTraining.bind(null, person.id, m.id)} className="mt-1">
                              <SubmitButton
                                variant="ghost"
                                className="!px-1.5 !py-0.5 text-xs"
                                confirm={`Record that ${displayName(person)} completed “${m.title}” today?`}
                              >
                                Sign off
                              </SubmitButton>
                            </form>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
