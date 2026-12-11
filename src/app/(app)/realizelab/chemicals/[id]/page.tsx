import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SubmitButton } from "@/components/form-controls";
import { Markdown } from "@/components/markdown";
import { Badge, ButtonLink, Card, DetailList, ExternalLink, PageHeader } from "@/components/ui";
import { displayName, requireMember } from "@/lib/auth";
import {
  chemicalStatuses,
  chemicalUseFrequencies,
  forbiddenReasonField,
  forbiddenStatus,
  nonStockChemicalStatuses,
  optionLabel,
  optionTone,
  units,
} from "@/lib/config";
import { daysUntil, formatDate, formatDateTime, formatMoney, formatNumber, relativeDays, today } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Chemical, ChemicalAuthorization, Profile } from "@/lib/types";
import { fileNameFromPath, isUuid, unwrap } from "@/lib/utils";
import { deleteChemical, markChemicalReceived } from "../actions";
import { HazardBadges } from "../hazard-badges";
import { itemUsage, knownProjects } from "../../usage/data";
import { UsageTable } from "../../usage/usage-table";
import { WithdrawalForm } from "../../usage/withdrawal-form";
import { revokeChemicalAccess } from "../../../admin/access-actions";
import { GrantAccessForm } from "../../../admin/grant-access-form";
import { WorkRecords, type WorkRecordRow } from "./work-records";

type AccessRow = ChemicalAuthorization & { person: Pick<Profile, "id" | "full_name" | "email" | "left_at"> | null };

export const metadata: Metadata = { title: "Chemical" };

export default async function ChemicalPage({ params }: PageProps<"/realizelab/chemicals/[id]">) {
  const profile = await requireMember();
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const supabase = await createClient();
  const chemical = unwrap<Chemical | null>(await supabase.from("chemicals").select("*").eq("id", id).maybeSingle());
  if (!chemical) notFound();
  const c = chemical;
  const expiresIn = c.expires_on ? daysUntil(c.expires_on) : null;
  const forbiddenReason = c.custom_fields.find((f) => f.key === forbiddenReasonField)?.value;
  const canTake = !nonStockChemicalStatuses.includes(c.status);
  const [usage, projects, workRecords, people, access] = await Promise.all([
    itemUsage(supabase, "chemical_id", c.id),
    knownProjects(supabase),
    supabase
      .from("chemical_work_records")
      .select("*, person:profiles!chemical_work_records_user_fkey(id, full_name, email)")
      .eq("chemical_id", c.id)
      .order("started_on", { ascending: false })
      .then(unwrap<WorkRecordRow[]>),
    profile.role === "admin"
      ? supabase
          .from("profiles")
          .select("id, full_name, email")
          .neq("role", "pending")
          .is("left_at", null)
          .then(unwrap<Pick<Profile, "id" | "full_name" | "email">[]>)
      : Promise.resolve([]),
    supabase
      .from("chemical_authorizations")
      .select("*, person:profiles!chemical_authorizations_user_fkey(id, full_name, email, left_at)")
      .eq("chemical_id", c.id)
      .then(unwrap<AccessRow[]>),
  ]);
  const isForbidden = c.status === forbiddenStatus;
  const myAccess = access.some((a) => a.user_id === profile.id);
  // People who left keep their access records (see their user page), but no longer use the chemical.
  const allowedPeople = access.filter((a) => !a.person?.left_at).sort((a, b) => displayName(a.person).localeCompare(displayName(b.person)));
  const peopleOptions = people
    .map((p) => ({ id: p.id, name: displayName(p) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const accessOptions = peopleOptions
    .filter((p) => !access.some((a) => a.user_id === p.id))
    .map((p) => ({ value: p.id, label: p.name }));

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: "/realizelab/chemicals", label: "Chemicals" }}
        title={c.name}
        badge={<Badge tone={optionTone(chemicalStatuses, c.status)}>{optionLabel(chemicalStatuses, c.status)}</Badge>}
        description={[c.category, c.cas_number && `CAS ${c.cas_number}`, c.formula].filter(Boolean).join(" · ")}
        actions={
          profile.role === "admin" && (
            <>
              {c.status === "ordered" && (
                <form action={markChemicalReceived.bind(null, c.id)}>
                  <SubmitButton pendingText="Saving…">Mark as received</SubmitButton>
                </form>
              )}
              <ButtonLink href={`/realizelab/chemicals/${c.id}/edit`} variant="secondary">
                Edit
              </ButtonLink>
              <form action={deleteChemical.bind(null, c.id)}>
                <SubmitButton variant="dangerGhost" confirm={`Delete “${c.name}” and its safety data sheet?`}>
                  Delete
                </SubmitButton>
              </form>
            </>
          )
        }
      />

      {c.status === forbiddenStatus && (
        <div role="alert" className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900">
          <p className="font-semibold">⛔ Forbidden in the lab — do not bring this into, store it in or use it in the lab.</p>
          {forbiddenReason && <p className="mt-0.5">{forbiddenReason}</p>}
        </div>
      )}

      {!isForbidden && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${myAccess ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-amber-200 bg-amber-50 text-amber-900"}`}
        >
          {myAccess ? (
            <strong>✓ You have been allowed to use this chemical.</strong>
          ) : (
            <>
              <strong>You have not been allowed to use this chemical yet.</strong> Ask an admin before you use it.
            </>
          )}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Safety" className="lg:col-span-1">
          <div className="space-y-4">
            <div>
              <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">Hazards</h3>
              <HazardBadges values={c.hazards} />
            </div>
            <div>
              <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">Safety data sheet</h3>
              {c.sds_path || c.sds_url ? (
                <ul className="space-y-1.5 text-sm">
                  {c.sds_path && (
                    <li>
                      <a
                        href={`/realizelab/chemicals/${c.id}/sds`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-medium text-indigo-700 hover:underline"
                      >
                        <span aria-hidden>📄</span> {fileNameFromPath(c.sds_path)}
                      </a>
                    </li>
                  )}
                  {c.sds_url && (
                    <li>
                      <ExternalLink href={c.sds_url}>Supplier SDS</ExternalLink>
                    </li>
                  )}
                </ul>
              ) : (
                <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">No safety data sheet has been added yet.</p>
              )}
            </div>
          </div>
        </Card>

        <Card title="Details" className="lg:col-span-2">
          <DetailList
            items={[
              ["Intended use", c.intended_use && <span className="whitespace-pre-line">{c.intended_use}</span>],
              ["Frequency of use", c.use_frequency && optionLabel(chemicalUseFrequencies, c.use_frequency)],
              ["Supplier", c.supplier],
              ["Catalog / product number", c.catalog_number],
              ["Product page", c.product_url && <ExternalLink href={c.product_url}>Open</ExternalLink>],
              ["Quantity", c.quantity !== null && `${formatNumber(c.quantity)} ${c.unit ?? ""}`],
              ["Price", c.cost !== null && formatMoney(c.cost)],
              ["Storage location", c.location],
              ["Received on", c.received_on && formatDate(c.received_on)],
              [
                "Expiry date",
                c.expires_on && expiresIn !== null && (
                  <span className={expiresIn < 0 ? "font-medium text-red-600" : undefined}>
                    {formatDate(c.expires_on)} ({expiresIn < 0 ? "expired " : ""}
                    {relativeDays(expiresIn)})
                  </span>
                ),
              ],
              ["Last updated", formatDateTime(c.updated_at)],
              ...c.custom_fields.map((f): [string, string] => [f.key, f.value]),
            ]}
          />
          {c.notes && (
            <div className="mt-6 border-t border-slate-100 pt-4">
              <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">Notes</h3>
              <Markdown>{c.notes}</Markdown>
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {canTake && (
          <Card title="Take from stock" className="lg:col-span-1">
            {!myAccess && (
              <p className="mb-3 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900">
                You have not been allowed to use this chemical yet: ask an admin first.
              </p>
            )}
            <WithdrawalForm
              itemType="chemical"
              itemId={c.id}
              defaultUnit={c.unit ?? "g"}
              units={units}
              unitHint={
                c.quantity !== null && c.unit
                  ? `Stock: ${formatNumber(c.quantity)} ${c.unit}. Amounts in ${c.unit} are subtracted from the stock automatically.`
                  : "The stock quantity of this chemical is not tracked; the amount is only logged."
              }
              projects={projects}
              today={today()}
            />
          </Card>
        )}
        <Card title="Usage history" className={canTake ? "lg:col-span-2" : "lg:col-span-3"}>
          <UsageTable rows={usage} me={profile} returnTo={`/realizelab/chemicals/${c.id}`} />
        </Card>
      </div>

      {!isForbidden && (
        <Card title={`Who may use this chemical (${allowedPeople.length})`}>
          <div className="space-y-4">
            {allowedPeople.length === 0 ? (
              <p className="text-sm text-slate-500">No one has been allowed to use it yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {allowedPeople.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                    <div className="min-w-0 text-sm">
                      {profile.role === "admin" ? (
                        <Link href={`/admin/users/${a.user_id}`} className="font-medium text-indigo-700 hover:underline">
                          {displayName(a.person)}
                        </Link>
                      ) : (
                        <span className="font-medium text-slate-800">{displayName(a.person)}</span>
                      )}
                      <span className="text-xs text-slate-500">
                        {" "}
                        · since {formatDate(a.granted_at)}
                        {a.note && ` · ${a.note}`}
                      </span>
                    </div>
                    {profile.role === "admin" && (
                      <form action={revokeChemicalAccess.bind(null, a.id)}>
                        <SubmitButton
                          variant="dangerGhost"
                          className="!px-2 !py-1 text-xs"
                          confirm={`Remove ${displayName(a.person)}'s access to ${c.name}?`}
                        >
                          Remove
                        </SubmitButton>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {profile.role === "admin" && (
              <div className="border-t border-slate-100 pt-4">
                <h3 className="mb-2 text-sm font-medium text-slate-700">Allow people to use it</h3>
                <GrantAccessForm
                  kind="chemical"
                  fixed={{ name: "chemical_id", value: c.id }}
                  selectName="user_id"
                  noun={{ one: "person", many: "people" }}
                  options={accessOptions}
                />
              </div>
            )}
          </div>
        </Card>
      )}

      <WorkRecords chemicalId={c.id} records={workRecords} usage={usage} people={peopleOptions} me={profile} today={today()} />
    </div>
  );
}
