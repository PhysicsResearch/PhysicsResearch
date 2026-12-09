import type { Metadata } from "next";
import Link from "next/link";
import { SubmitButton } from "@/components/form-controls";
import { Badge, Card, PageHeader, tableClass } from "@/components/ui";
import { displayName, requireAdmin } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Profile, Role } from "@/lib/types";
import { unwrap } from "@/lib/utils";
import { setRole } from "./actions";

export const metadata: Metadata = { title: "Users" };

const roleInfo: Record<Role, { label: string; tone: "amber" | "blue" | "green" }> = {
  pending: { label: "No access", tone: "amber" },
  member: { label: "Member", tone: "blue" },
  admin: { label: "Admin", tone: "green" },
};

export default async function AdminPage() {
  const me = await requireAdmin();
  const supabase = await createClient();
  const [people, access, chemicalAccess] = await Promise.all([
    supabase.from("profiles").select("*").order("created_at", { ascending: false }).then(unwrap<Profile[]>),
    supabase.from("machine_authorizations").select("user_id").then(unwrap<{ user_id: string }[]>),
    supabase.from("chemical_authorizations").select("user_id").then(unwrap<{ user_id: string }[]>),
  ]);
  const machineCount = (userId: string) => access.filter((a) => a.user_id === userId).length;
  const chemicalCount = (userId: string) => chemicalAccess.filter((a) => a.user_id === userId).length;
  const pending = people.filter((p) => p.role === "pending");
  const others = people.filter((p) => p.role !== "pending");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Users"
        description="Approve new accounts and choose what people can do. Click a name to see their test results and to choose which machines and chemicals they may use."
      />

      <Card title={`Waiting for approval (${pending.length})`}>
        {pending.length === 0 ? (
          <p className="text-sm text-slate-500">No one is waiting.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {pending.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-medium text-slate-900">{displayName(p)}</p>
                  <p className="text-xs text-slate-500">
                    {p.email} · signed up {formatDate(p.created_at)}
                  </p>
                </div>
                <form action={setRole.bind(null, p.id, "member")}>
                  <SubmitButton pendingText="Approving…">Approve</SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className={tableClass.wrapper}>
        <table className={tableClass.table}>
          <thead>
            <tr>
              <th className={tableClass.th}>Name</th>
              <th className={tableClass.th}>Email</th>
              <th className={tableClass.th}>Role</th>
              <th className={tableClass.th}>Machines</th>
              <th className={tableClass.th}>Chemicals</th>
              <th className={tableClass.th}>Since</th>
              <th className={tableClass.th}>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {others.map((p) => (
              <tr key={p.id} className={tableClass.row}>
                <td className={`${tableClass.td} font-medium text-slate-900`}>
                  <Link href={`/admin/users/${p.id}`} className="text-indigo-700 hover:underline">
                    {displayName(p)}
                  </Link>
                  {p.id === me.id && <span className="ml-1 text-xs text-slate-400">(you)</span>}
                </td>
                <td className={tableClass.td}>{p.email}</td>
                <td className={tableClass.td}>
                  <Badge tone={roleInfo[p.role].tone}>{roleInfo[p.role].label}</Badge>
                </td>
                <td className={tableClass.td}>
                  <Link href={`/admin/users/${p.id}`} className="text-slate-700 hover:text-indigo-700 hover:underline">
                    {machineCount(p.id) === 0 ? "None" : machineCount(p.id)}
                  </Link>
                </td>
                <td className={tableClass.td}>
                  <Link href={`/admin/users/${p.id}`} className="text-slate-700 hover:text-indigo-700 hover:underline">
                    {chemicalCount(p.id) === 0 ? "None" : chemicalCount(p.id)}
                  </Link>
                </td>
                <td className={`${tableClass.td} whitespace-nowrap`}>{formatDate(p.created_at)}</td>
                <td className={`${tableClass.td} text-right`}>
                  <div className="flex justify-end gap-1">
                    {p.role === "member" && (
                      <form action={setRole.bind(null, p.id, "admin")}>
                        <SubmitButton variant="ghost" className="!py-1 text-xs" confirm={`Make ${displayName(p)} an admin?`}>
                          Make admin
                        </SubmitButton>
                      </form>
                    )}
                    {p.role === "admin" && p.id !== me.id && (
                      <form action={setRole.bind(null, p.id, "member")}>
                        <SubmitButton variant="ghost" className="!py-1 text-xs" confirm={`Remove admin rights from ${displayName(p)}?`}>
                          Make member
                        </SubmitButton>
                      </form>
                    )}
                    {p.id !== me.id && (
                      <form action={setRole.bind(null, p.id, "pending")}>
                        <SubmitButton variant="dangerGhost" className="!py-1 text-xs" confirm={`Remove ${displayName(p)}'s access to the site?`}>
                          Remove access
                        </SubmitButton>
                      </form>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
