import type { Metadata } from "next";
import Link from "next/link";
import { Card, inputClass, PageHeader } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { searchTerm } from "@/lib/lab";
import { createClient } from "@/lib/supabase/server";
import { unwrap } from "@/lib/utils";
import { knownProjects, withdrawalSelect, type WithdrawalRow } from "./data";
import { UsageTable } from "./usage-table";

export const metadata: Metadata = { title: "Usage log" };

const LIMIT = 500;

export default async function UsagePage({ searchParams }: PageProps<"/realizelab/usage">) {
  const profile = await requireMember();
  const params = await searchParams;
  const q = searchTerm(params.q);
  const needle = q.toLowerCase();
  const type = params.type === "chemical" || params.type === "filament" ? params.type : "";
  const project = typeof params.project === "string" ? params.project : "";
  const mine = params.mine === "1";

  const supabase = await createClient();
  let query = supabase
    .from("withdrawals")
    .select(`${withdrawalSelect}, chemical:chemicals(id, name), filament:filaments(id, name)`)
    .order("taken_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(LIMIT);
  if (type === "chemical") query = query.not("chemical_id", "is", null);
  if (type === "filament") query = query.not("filament_id", "is", null);
  if (project) query = query.eq("project", project);
  if (mine) query = query.eq("user_id", profile.id);

  const [all, projects] = await Promise.all([query.then(unwrap<WithdrawalRow[]>), knownProjects(supabase)]);
  const rows = needle
    ? all.filter((w) =>
        [w.purpose, w.project, w.chemical?.name, w.filament?.name, w.profile?.full_name, w.profile?.email].some((v) =>
          v?.toLowerCase().includes(needle),
        ),
      )
    : all;
  const filtered = Boolean(q || type || project || mine);
  // After editing an entry, come back to the same filtered list.
  const filters = new URLSearchParams(
    Object.entries({ q, type, project, mine: mine ? "1" : "" }).filter(([, value]) => value),
  ).toString();
  const returnTo = `/realizelab/usage${filters ? `?${filters}` : ""}`;

  return (
    <div>
      <PageHeader
        title="Usage log"
        description="Everything taken out of the chemical and filament stock. To register something, open the chemical or filament and use “Take from stock”. You can edit or delete your own entries, for example when material was brought back unused: the stock is corrected."
      />

      <form className="mb-4 flex flex-wrap items-center gap-2" role="search">
        <input name="q" defaultValue={q} placeholder="Search purpose, item, person…" className={`${inputClass} max-w-xs`} />
        <select name="type" defaultValue={type} className={`${inputClass} w-auto`}>
          <option value="">Chemicals and filaments</option>
          <option value="chemical">Chemicals</option>
          <option value="filament">Filaments</option>
        </select>
        <select name="project" defaultValue={project} className={`${inputClass} w-auto`}>
          <option value="">Any project</option>
          {projects.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 px-1 text-sm text-slate-700">
          <input type="checkbox" name="mine" value="1" defaultChecked={mine} className="h-4 w-4 rounded border-slate-300" />
          Only mine
        </label>
        <button type="submit" className="rounded-md bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-900">
          Filter
        </button>
        {filtered && (
          <Link href="/realizelab/usage" className="text-sm text-slate-500 hover:text-slate-800">
            Clear
          </Link>
        )}
      </form>

      <Card>
        <UsageTable rows={rows} me={profile} returnTo={returnTo} showItem />
      </Card>
      <p className="mt-3 text-xs text-slate-500">
        {rows.length} entr{rows.length === 1 ? "y" : "ies"}
        {all.length === LIMIT && ` (only the latest ${LIMIT} are searched)`}
      </p>
    </div>
  );
}
