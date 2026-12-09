import type { Metadata } from "next";
import Link from "next/link";
import { Badge, ButtonLink, EmptyState, inputClass, PageHeader, tableClass } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import {
  chemicalStatuses,
  chemicalUseFrequencies,
  forbiddenReasonField,
  forbiddenStatus,
  hazards,
  nonStockChemicalStatuses,
  optionLabel,
  optionTone,
  warnDays,
} from "@/lib/config";
import { daysUntil, formatDate, formatNumber } from "@/lib/format";
import { searchTerm } from "@/lib/lab";
import { createClient } from "@/lib/supabase/server";
import type { Chemical } from "@/lib/types";
import { unwrap } from "@/lib/utils";
import { HazardBadges } from "./hazard-badges";

export const metadata: Metadata = { title: "Chemicals" };

export default async function ChemicalsPage({ searchParams }: PageProps<"/realizelab/chemicals">) {
  const profile = await requireMember();
  const params = await searchParams;
  const q = searchTerm(params.q);
  const status = typeof params.status === "string" ? params.status : "";
  const hazard = typeof params.hazard === "string" ? params.hazard : "";

  const supabase = await createClient();
  let query = supabase.from("chemicals").select("*").order("name");
  if (q) {
    query = query.or(
      ["name", "cas_number", "supplier", "catalog_number", "category", "location", "intended_use"].map((c) => `${c}.ilike.*${q}*`).join(","),
    );
  }
  if (status) query = query.eq("status", status);
  else query = query.not("status", "in", `(${nonStockChemicalStatuses.join(",")})`);
  if (hazard) query = query.contains("hazards", [hazard]);
  const [chemicals, forbidden, myAccess] = await Promise.all([
    query.then(unwrap<Chemical[]>),
    supabase
      .from("chemicals")
      .select("id, name, category, hazards, custom_fields")
      .eq("status", forbiddenStatus)
      .order("name")
      .then(unwrap<Pick<Chemical, "id" | "name" | "category" | "hazards" | "custom_fields">[]>),
    supabase.from("chemical_authorizations").select("chemical_id").eq("user_id", profile.id).then(unwrap<{ chemical_id: string }[]>),
  ]);
  const mine = new Set(myAccess.map((a) => a.chemical_id));
  const filtered = Boolean(q || status || hazard);

  return (
    <div>
      <PageHeader
        title="Chemicals"
        description="Every chemical in the lab, with supplier links and safety data sheets. Only approved chemicals may be brought into or used in the lab."
        actions={profile.role === "admin" && <ButtonLink href="/realizelab/chemicals/new">+ Add chemical</ButtonLink>}
      />

      {forbidden.length > 0 && !status && (
        <section className="mb-6 rounded-lg border border-red-300 bg-red-50 p-4" aria-labelledby="forbidden-heading">
          <h2 id="forbidden-heading" className="text-sm font-semibold text-red-900">
            ⛔ Forbidden in the lab
          </h2>
          <p className="mt-0.5 text-xs text-red-800">These may not be brought into, stored in or used in the lab.</p>
          <ul className="mt-3 divide-y divide-red-200">
            {forbidden.map((c) => {
              const reason = c.custom_fields.find((f) => f.key === forbiddenReasonField)?.value;
              return (
                <li key={c.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-2">
                  <div className="min-w-0">
                    <Link href={`/realizelab/chemicals/${c.id}`} className="text-sm font-medium text-red-900 hover:underline">
                      {c.name}
                    </Link>
                    {reason && <p className="text-xs text-red-800">{reason}</p>}
                  </div>
                  <HazardBadges values={c.hazards} />
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <form className="mb-4 flex flex-wrap gap-2" role="search">
        <input name="q" defaultValue={q} placeholder="Search name, CAS number, supplier, use…" className={`${inputClass} max-w-sm`} />
        <select name="hazard" defaultValue={hazard} className={`${inputClass} w-auto`}>
          <option value="">Any hazard</option>
          {hazards.map((h) => (
            <option key={h.value} value={h.value}>
              {h.label}
            </option>
          ))}
        </select>
        <select name="status" defaultValue={status} className={`${inputClass} w-auto`}>
          <option value="">Current stock</option>
          {chemicalStatuses.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <button type="submit" className="rounded-md bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-900">
          Filter
        </button>
        {filtered && (
          <Link href="/realizelab/chemicals" className="self-center text-sm text-slate-500 hover:text-slate-800">
            Clear
          </Link>
        )}
      </form>

      {chemicals.length === 0 ? (
        <EmptyState title={filtered ? "No chemicals match your filters." : "No chemicals yet."}>
          {profile.role === "admin" && !filtered && "Use “Add chemical” to register the first one."}
        </EmptyState>
      ) : (
        <div className={tableClass.wrapper}>
          <table className={tableClass.table}>
            <thead>
              <tr>
                <th className={tableClass.th}>Name</th>
                <th className={tableClass.th}>CAS</th>
                <th className={tableClass.th}>Hazards</th>
                <th className={tableClass.th}>Use</th>
                <th className={tableClass.th}>Quantity</th>
                <th className={tableClass.th}>Location</th>
                <th className={tableClass.th}>Status</th>
                <th className={tableClass.th}>Your access</th>
                <th className={tableClass.th}>Expires</th>
                <th className={tableClass.th}>SDS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {chemicals.map((c) => {
                const days = c.expires_on ? daysUntil(c.expires_on) : null;
                return (
                  <tr key={c.id} className={tableClass.row}>
                    <td className={tableClass.td}>
                      <Link href={`/realizelab/chemicals/${c.id}`} className="font-medium text-indigo-700 hover:underline">
                        {c.name}
                      </Link>
                      {(c.category || c.supplier) && (
                        <div className="text-xs text-slate-500">{[c.category, c.supplier].filter(Boolean).join(" · ")}</div>
                      )}
                    </td>
                    <td className={`${tableClass.td} whitespace-nowrap font-mono text-xs`}>{c.cas_number || "—"}</td>
                    <td className={tableClass.td}>
                      <HazardBadges values={c.hazards} />
                    </td>
                    <td className={`${tableClass.td} max-w-xs`}>
                      {c.use_frequency && (
                        <div className="whitespace-nowrap font-medium text-slate-800">{optionLabel(chemicalUseFrequencies, c.use_frequency)}</div>
                      )}
                      {c.intended_use ? (
                        <div className="line-clamp-2 text-xs text-slate-500" title={c.intended_use}>
                          {c.intended_use}
                        </div>
                      ) : (
                        !c.use_frequency && <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className={`${tableClass.td} whitespace-nowrap`}>
                      {c.quantity !== null ? `${formatNumber(c.quantity)} ${c.unit ?? ""}` : "—"}
                    </td>
                    <td className={tableClass.td}>{c.location || "—"}</td>
                    <td className={tableClass.td}>
                      <Badge tone={optionTone(chemicalStatuses, c.status)}>{optionLabel(chemicalStatuses, c.status)}</Badge>
                    </td>
                    <td className={tableClass.td}>
                      {mine.has(c.id) ? <Badge tone="green">✓ Allowed</Badge> : <span className="text-xs text-slate-400">Not given</span>}
                    </td>
                    <td className={`${tableClass.td} whitespace-nowrap`}>
                      {c.expires_on && days !== null ? (
                        <span className={days < 0 ? "font-medium text-red-600" : days <= warnDays.chemicalExpiry ? "font-medium text-amber-700" : ""}>
                          {formatDate(c.expires_on)}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className={`${tableClass.td} whitespace-nowrap`}>
                      {c.sds_path ? (
                        <a href={`/realizelab/chemicals/${c.id}/sds`} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline">
                          PDF
                        </a>
                      ) : c.sds_url ? (
                        <a href={c.sds_url} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline">
                          Link ↗
                        </a>
                      ) : (
                        <Badge tone="amber">Missing</Badge>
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
        {chemicals.length} chemical{chemicals.length === 1 ? "" : "s"}
        {!status && " in stock or on order (disposed and forbidden chemicals are not counted; choose them under the status filter)"}
      </p>
    </div>
  );
}
