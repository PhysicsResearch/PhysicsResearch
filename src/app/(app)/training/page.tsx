import type { Metadata } from "next";
import Link from "next/link";
import { Badge, ButtonLink, Card, EmptyState, PageHeader, ProgressBar } from "@/components/ui";
import { displayName, requireMember } from "@/lib/auth";
import { site, trainingSectionLabel, trainingSections } from "@/lib/config";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { moduleStateLabel, moduleStateTone } from "@/lib/training";
import { loadMyTrainings } from "./data";

export const metadata: Metadata = { title: "Trainings" };

export default async function TrainingPage() {
  const profile = await requireMember();
  const isAdmin = profile.role === "admin";
  const supabase = await createClient();
  const { modules, assignments, assignedIds, statusOf } = await loadMyTrainings(supabase, profile.id);

  const moduleById = new Map(modules.map((m) => [m.id, m]));
  const assigned = assignments.flatMap((a) => {
    const m = moduleById.get(a.module_id); // a draft is not visible to members until it is published
    return m ? [{ assignment: a, module: m, status: statusOf(m) }] : [];
  });
  const toDo = assigned.filter((x) => x.status.state !== "completed");
  const done = assigned.filter((x) => x.status.state === "completed");

  return (
    <div className="space-y-8">
      <PageHeader
        title="Trainings"
        description={`Trainings for ${site.labName} and ${site.clusterName}. Complete the trainings you need before using the equipment; each training is divided into parts, and you pass each part's quiz to continue.`}
        actions={
          isAdmin && (
            <>
              <ButtonLink href="/training/records" variant="secondary">
                Training records
              </ButtonLink>
              <ButtonLink href="/training/manage">Manage trainings</ButtonLink>
            </>
          )
        }
      />

      {assigned.length > 0 && (
        <Card title={toDo.length > 0 ? `Assigned to you · ${toDo.length} to do` : "Assigned to you · all done"}>
          <ul className="divide-y divide-slate-100">
            {[...toDo, ...done].map(({ assignment, module, status }) => (
              <li key={assignment.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/training/${module.id}`} className="font-medium text-slate-800 hover:text-indigo-700">
                      {module.title}
                    </Link>
                    <span className="text-xs text-slate-500">{trainingSectionLabel(module.section)}</span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Assigned {formatDate(assignment.assigned_at)}
                    {assignment.assigner && ` by ${displayName(assignment.assigner)}`}
                    {assignment.note && ` · ${assignment.note}`}
                    {status.state === "completed" && status.validUntil && ` · valid until ${formatDate(status.validUntil)}`}
                  </p>
                </div>
                <Badge tone={moduleStateTone[status.state]}>
                  {moduleStateLabel[status.state]}
                  {status.state === "in_progress" && ` ${status.done}/${status.total}`}
                </Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {modules.length === 0 ? (
        <EmptyState title="No trainings available yet.">
          {isAdmin && (
            <Link href="/training/manage" className="text-indigo-600 hover:underline">
              Create the first training
            </Link>
          )}
        </EmptyState>
      ) : (
        trainingSections.map((section) => {
          const inSection = modules.filter((m) => m.section === section.value);
          return (
            <section key={section.value} id={section.value} className="scroll-mt-6">
              <h2 className="mb-3 text-lg font-semibold text-slate-900">{section.label}</h2>
              {inSection.length === 0 ? (
                <p className="text-sm text-slate-500">No {section.label} trainings yet.</p>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {inSection.map((m) => {
                    const status = statusOf(m);
                    return (
                      <Link
                        key={m.id}
                        href={`/training/${m.id}`}
                        className="group flex flex-col rounded-lg border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300 hover:shadow"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="font-semibold text-slate-900 group-hover:text-indigo-700">{m.title}</h3>
                          <div className="flex shrink-0 flex-wrap justify-end gap-1">
                            {!m.is_published && <Badge tone="amber">Draft</Badge>}
                            {assignedIds.has(m.id) && status.state !== "completed" && <Badge tone="amber">Assigned to you</Badge>}
                            <Badge tone={moduleStateTone[status.state]}>{moduleStateLabel[status.state]}</Badge>
                          </div>
                        </div>
                        {m.description && <p className="mt-1 line-clamp-2 text-sm text-slate-600">{m.description}</p>}
                        <div className="mt-4 space-y-1.5">
                          <ProgressBar value={status.done} total={status.total} />
                          <p className="text-xs text-slate-500">
                            {status.done} of {status.total} parts done
                            {m.valid_months && ` · renew every ${m.valid_months} months`}
                            {status.state === "completed" && status.validUntil && ` · valid until ${formatDate(status.validUntil)}`}
                            {status.state === "expired" && status.validUntil && ` · expired ${formatDate(status.validUntil)}`}
                          </p>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })
      )}
    </div>
  );
}
