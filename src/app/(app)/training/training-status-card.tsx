import Link from "next/link";
import { Badge, Card, ProgressBar } from "@/components/ui";
import { type TrainingSection, trainingSectionLabel } from "@/lib/config";
import { formatDate } from "@/lib/format";
import { moduleStateLabel, moduleStateTone } from "@/lib/training";
import type { MyTrainings } from "./data";

/** "Your training" card for one section of the site; trainings assigned to the person and not yet done come first. */
export function TrainingStatusCard({ section, trainings }: { section: TrainingSection; trainings: MyTrainings }) {
  const { assignedIds, statusOf } = trainings;
  const rows = trainings.modules
    .filter((m) => m.section === section)
    .map((m) => ({ module: m, status: statusOf(m) }))
    .map((r) => ({ ...r, toDo: assignedIds.has(r.module.id) && r.status.state !== "completed" }));
  const sorted = [...rows.filter((r) => r.toDo), ...rows.filter((r) => !r.toDo)];

  return (
    <Card
      title="Your training"
      actions={
        <Link href={`/training#${section}`} className="text-sm text-indigo-600 hover:underline">
          Open
        </Link>
      }
    >
      {sorted.length === 0 ? (
        <p className="text-sm text-slate-500">No {trainingSectionLabel(section)} trainings published yet.</p>
      ) : (
        <ul className="space-y-3">
          {sorted.map(({ module, status, toDo }) => (
            <li key={module.id}>
              <div className="flex items-start justify-between gap-2">
                <Link href={`/training/${module.id}`} className="text-sm font-medium text-slate-800 hover:text-indigo-700">
                  {module.title}
                </Link>
                <div className="flex shrink-0 flex-wrap justify-end gap-1">
                  {toDo && <Badge tone="amber">Assigned</Badge>}
                  <Badge tone={moduleStateTone[status.state]}>{moduleStateLabel[status.state]}</Badge>
                </div>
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
  );
}
