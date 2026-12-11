import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SubmitButton } from "@/components/form-controls";
import { Markdown } from "@/components/markdown";
import { Badge, ButtonLink, Card, DetailList, ExternalLink, PageHeader } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { filamentStatuses, filamentWithdrawalUnits, optionLabel, optionTone } from "@/lib/config";
import { formatDate, formatDateTime, formatMoney, formatNumber, today } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Filament } from "@/lib/types";
import { isUuid, unwrap } from "@/lib/utils";
import { deleteFilament, markFilamentReceived } from "../actions";
import { formatWeight, totalValue, totalWeight } from "../stock";
import { itemUsage, knownProjects } from "../../usage/data";
import { UsageTable } from "../../usage/usage-table";
import { WithdrawalForm } from "../../usage/withdrawal-form";

export const metadata: Metadata = { title: "Filament" };

export default async function FilamentPage({ params }: PageProps<"/realizelab/filaments/[id]">) {
  const profile = await requireMember();
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const supabase = await createClient();
  const filament = unwrap<Filament | null>(await supabase.from("filaments").select("*").eq("id", id).maybeSingle());
  if (!filament) notFound();
  const f = filament;
  const [usage, projects] = await Promise.all([itemUsage(supabase, "filament_id", f.id), knownProjects(supabase)]);

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: "/realizelab/filaments", label: "Filaments" }}
        title={f.name}
        badge={<Badge tone={optionTone(filamentStatuses, f.status)}>{optionLabel(filamentStatuses, f.status)}</Badge>}
        description={[f.material, f.color, f.diameter_mm !== null && `${formatNumber(f.diameter_mm)} mm`].filter(Boolean).join(" · ")}
        actions={
          profile.role === "admin" && (
            <>
              {f.status === "ordered" && (
                <form action={markFilamentReceived.bind(null, f.id)}>
                  <SubmitButton pendingText="Saving…">Mark as received</SubmitButton>
                </form>
              )}
              <ButtonLink href={`/realizelab/filaments/${f.id}/edit`} variant="secondary">
                Edit
              </ButtonLink>
              <form action={deleteFilament.bind(null, f.id)}>
                <SubmitButton variant="dangerGhost" confirm={`Delete “${f.name}”?`}>
                  Delete
                </SubmitButton>
              </form>
            </>
          )
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Stock" className="lg:col-span-1">
          <DetailList
            items={[
              ["Spools", f.quantity !== null && formatNumber(f.quantity)],
              ["Spool weight", f.spool_weight_g !== null && formatWeight(f.spool_weight_g)],
              ["Total weight", totalWeight(f) !== null && formatWeight(totalWeight(f))],
              ["Price per spool", f.unit_price !== null && formatMoney(f.unit_price)],
              ["Total value", totalValue(f) !== null && formatMoney(totalValue(f))],
              ["Storage location", f.location],
            ]}
          />
        </Card>

        <Card title="Details" className="lg:col-span-2">
          <DetailList
            items={[
              ["Brand", f.brand],
              ["Material", f.material],
              ["Colour", f.color],
              ["Diameter", f.diameter_mm !== null && `${formatNumber(f.diameter_mm)} mm`],
              ["Supplier", f.supplier],
              ["Product page", f.product_url && <ExternalLink href={f.product_url}>Open</ExternalLink>],
              ["Ordered on", f.ordered_on && formatDate(f.ordered_on)],
              ["Received on", f.received_on && formatDate(f.received_on)],
              ["Last updated", formatDateTime(f.updated_at)],
              ...f.custom_fields.map((field): [string, string] => [field.key, field.value]),
            ]}
          />
          {f.notes && (
            <div className="mt-6 border-t border-slate-100 pt-4">
              <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">Notes</h3>
              <Markdown>{f.notes}</Markdown>
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Take from stock" className="lg:col-span-1">
          <WithdrawalForm
            itemType="filament"
            itemId={f.id}
            defaultUnit="spools"
            units={filamentWithdrawalUnits}
            unitHint={
              f.quantity !== null
                ? `Stock: ${formatNumber(f.quantity)} spool${f.quantity === 1 ? "" : "s"}. Taking whole spools lowers the count; use g for part of a spool.`
                : "Use “spools” for whole spools or g for part of a spool."
            }
            projects={projects}
            today={today()}
          />
        </Card>
        <Card title="Usage history" className="lg:col-span-2">
          <UsageTable rows={usage} me={profile} returnTo={`/realizelab/filaments/${f.id}`} />
        </Card>
      </div>
    </div>
  );
}
