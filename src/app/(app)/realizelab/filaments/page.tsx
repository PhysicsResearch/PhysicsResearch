import type { Metadata } from "next";
import Link from "next/link";
import { Badge, ButtonLink, EmptyState, inputClass, PageHeader, tableClass } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { filamentStatuses, optionLabel, optionTone } from "@/lib/config";
import { formatDate, formatMoney } from "@/lib/format";
import { searchTerm } from "@/lib/lab";
import { createClient } from "@/lib/supabase/server";
import type { Filament } from "@/lib/types";
import { unwrap } from "@/lib/utils";
import { formatWeight, totalValue, totalWeight } from "./stock";

export const metadata: Metadata = { title: "Filaments" };

export default async function FilamentsPage({ searchParams }: PageProps<"/realizelab/filaments">) {
  const profile = await requireMember();
  const params = await searchParams;
  const q = searchTerm(params.q);
  const needle = q.toLowerCase();
  const status = typeof params.status === "string" ? params.status : "";
  const material = typeof params.material === "string" ? params.material : "";

  // The filament list is small, so it is filtered here rather than in the database.
  const supabase = await createClient();
  const all = unwrap<Filament[]>(await supabase.from("filaments").select("*").order("material").order("name"));
  const materials = [...new Set(all.map((f) => f.material).filter((m): m is string => Boolean(m)))].sort();

  const filaments = all.filter(
    (f) =>
      (status ? f.status === status : f.status !== "used_up") &&
      (!material || f.material === material) &&
      (!needle || [f.name, f.brand, f.material, f.color, f.supplier, f.location].some((v) => v?.toLowerCase().includes(needle))),
  );
  const filtered = Boolean(q || status || material);

  const spools = filaments.reduce((sum, f) => sum + (f.quantity ?? 0), 0);
  const grams = filaments.reduce((sum, f) => sum + (totalWeight(f) ?? 0), 0);
  const value = filaments.reduce((sum, f) => sum + (totalValue(f) ?? 0), 0);

  return (
    <div>
      <PageHeader
        title="Filaments"
        description="Filament stock and orders. Dry hygroscopic materials (nylon, PVA, BVOH, TPU, PC) before printing."
        actions={profile.role === "admin" && <ButtonLink href="/realizelab/filaments/new">+ Add filament</ButtonLink>}
      />

      <form className="mb-4 flex flex-wrap gap-2" role="search">
        <input name="q" defaultValue={q} placeholder="Search name, brand, colour, supplier…" className={`${inputClass} max-w-sm`} />
        <select name="material" defaultValue={material} className={`${inputClass} w-auto`}>
          <option value="">Any material</option>
          {materials.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <select name="status" defaultValue={status} className={`${inputClass} w-auto`}>
          <option value="">Current stock and orders</option>
          {filamentStatuses.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <button type="submit" className="rounded-md bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-900">
          Filter
        </button>
        {filtered && (
          <Link href="/realizelab/filaments" className="self-center text-sm text-slate-500 hover:text-slate-800">
            Clear
          </Link>
        )}
      </form>

      {filaments.length === 0 ? (
        <EmptyState title={filtered ? "No filaments match your filters." : "No filaments yet."}>
          {profile.role === "admin" && !filtered && "Use “Add filament” to register the first one."}
        </EmptyState>
      ) : (
        <div className={tableClass.wrapper}>
          <table className={tableClass.table}>
            <thead>
              <tr>
                <th className={tableClass.th}>Name</th>
                <th className={tableClass.th}>Material</th>
                <th className={tableClass.th}>Colour</th>
                <th className={`${tableClass.th} text-right`}>Spool</th>
                <th className={`${tableClass.th} text-right`}>Spools</th>
                <th className={`${tableClass.th} text-right`}>Price / spool</th>
                <th className={`${tableClass.th} text-right`}>Value</th>
                <th className={tableClass.th}>Status</th>
                <th className={tableClass.th}>Ordered</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filaments.map((f) => (
                <tr key={f.id} className={tableClass.row}>
                  <td className={tableClass.td}>
                    <Link href={`/realizelab/filaments/${f.id}`} className="font-medium text-indigo-700 hover:underline">
                      {f.name}
                    </Link>
                    {f.supplier && <div className="text-xs text-slate-500">{f.supplier}</div>}
                  </td>
                  <td className={`${tableClass.td} whitespace-nowrap`}>{f.material || "—"}</td>
                  <td className={tableClass.td}>{f.color || "—"}</td>
                  <td className={`${tableClass.td} whitespace-nowrap text-right`}>{formatWeight(f.spool_weight_g)}</td>
                  <td className={`${tableClass.td} text-right`}>{f.quantity ?? "—"}</td>
                  <td className={`${tableClass.td} whitespace-nowrap text-right`}>{formatMoney(f.unit_price)}</td>
                  <td className={`${tableClass.td} whitespace-nowrap text-right`}>{formatMoney(totalValue(f))}</td>
                  <td className={tableClass.td}>
                    <Badge tone={optionTone(filamentStatuses, f.status)}>{optionLabel(filamentStatuses, f.status)}</Badge>
                  </td>
                  <td className={`${tableClass.td} whitespace-nowrap`}>{f.ordered_on ? formatDate(f.ordered_on) : "—"}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-medium text-slate-800">
              <tr>
                <td className={tableClass.td} colSpan={3}>
                  Total
                </td>
                <td className={`${tableClass.td} whitespace-nowrap text-right`}>{formatWeight(grams)}</td>
                <td className={`${tableClass.td} text-right`}>{spools}</td>
                <td className={tableClass.td} />
                <td className={`${tableClass.td} whitespace-nowrap text-right`}>{formatMoney(value)}</td>
                <td className={tableClass.td} colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      <p className="mt-3 text-xs text-slate-500">
        {filaments.length} filament{filaments.length === 1 ? "" : "s"}
        {!status && " (used-up filaments are hidden; choose “Used up” to see them)"}
      </p>
    </div>
  );
}
