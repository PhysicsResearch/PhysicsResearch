import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { Badge, Card, PageHeader } from "@/components/ui";
import { hasAccess, requireUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Chemical, ChemicalAuthorization, Machine, MachineAuthorization } from "@/lib/types";
import { unwrap } from "@/lib/utils";
import { NameForm, PasswordForm } from "./account-forms";

export const metadata: Metadata = { title: "Your account" };

const roleLabel = { pending: "Waiting for approval", member: "Member", admin: "Administrator" } as const;

export default async function AccountPage({ searchParams }: PageProps<"/account">) {
  const profile = await requireUser();
  const { reset } = await searchParams;
  const supabase = await createClient();
  const myMachines =
    !hasAccess(profile)
      ? []
      : unwrap<(Pick<MachineAuthorization, "id" | "granted_at"> & { machine: Pick<Machine, "id" | "name"> | null })[]>(
          await supabase.from("machine_authorizations").select("id, granted_at, machine:machines(id, name)").eq("user_id", profile.id),
        ).sort((a, b) => (a.machine?.name ?? "").localeCompare(b.machine?.name ?? ""));
  const myChemicals =
    !hasAccess(profile)
      ? []
      : unwrap<(Pick<ChemicalAuthorization, "id" | "granted_at"> & { chemical: Pick<Chemical, "id" | "name"> | null })[]>(
          await supabase.from("chemical_authorizations").select("id, granted_at, chemical:chemicals(id, name)").eq("user_id", profile.id),
        ).sort((a, b) => (a.chemical?.name ?? "").localeCompare(b.chemical?.name ?? ""));

  return (
    <>
      <SiteHeader profile={profile} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <PageHeader
          title="Your account"
          description={profile.email}
          badge={
            profile.left_at ? (
              <Badge>Inactive since {formatDate(profile.left_at)}</Badge>
            ) : (
              <Badge tone={profile.role === "pending" ? "amber" : "blue"}>{roleLabel[profile.role]}</Badge>
            )
          }
        />
        {reset && (
          <p className="mb-6 rounded-md border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-900">
            You followed a password reset link. Choose a new password below.
          </p>
        )}
        <div className="grid gap-6 md:grid-cols-2">
          <Card title="Profile">
            <NameForm fullName={profile.full_name ?? ""} />
          </Card>
          <Card title="Password">
            <PasswordForm />
          </Card>
        </div>
        {hasAccess(profile) && (
          <Card title="Machines you may use" className="mt-6">
            {myMachines.length === 0 ? (
              <p className="text-sm text-slate-500">
                You have not been given access to any machine yet. Complete the required training and ask an admin.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {myMachines.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                    {a.machine ? (
                      <Link href={`/realizelab/machines/${a.machine.id}`} className="font-medium text-indigo-700 hover:underline">
                        {a.machine.name}
                      </Link>
                    ) : (
                      <span>Deleted machine</span>
                    )}
                    <span className="text-xs text-slate-500">since {formatDate(a.granted_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
        {hasAccess(profile) && (
          <Card title="Chemicals you may use" className="mt-6">
            {myChemicals.length === 0 ? (
              <p className="text-sm text-slate-500">You have not been allowed to use any chemical yet. Ask an admin before you use one.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {myChemicals.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                    {a.chemical ? (
                      <Link href={`/realizelab/chemicals/${a.chemical.id}`} className="font-medium text-indigo-700 hover:underline">
                        {a.chemical.name}
                      </Link>
                    ) : (
                      <span>Deleted chemical</span>
                    )}
                    <span className="text-xs text-slate-500">since {formatDate(a.granted_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
      </main>
    </>
  );
}
