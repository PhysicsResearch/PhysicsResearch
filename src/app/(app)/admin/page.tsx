import type { Metadata } from "next";
import Link from "next/link";
import { SubmitButton } from "@/components/form-controls";
import { Badge, Card, PageHeader, tableClass } from "@/components/ui";
import { displayName, requireAdmin } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Profile, Role } from "@/lib/types";
import { unwrap } from "@/lib/utils";
import { deleteConfirm } from "./delete-confirm";
import { deleteUser, setActive, setRole } from "./actions";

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
  const inactive = people
    .filter((p) => p.left_at)
    .sort((a, b) => (b.left_at ?? "").localeCompare(a.left_at ?? ""));
  const pending = people.filter((p) => !p.left_at && p.role === "pending");
  const active = people.filter((p) => !p.left_at && p.role !== "pending");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Users"
        description="Approve new accounts and choose what people can do. Click a name to see their test results and to choose which machines and chemicals they may use. When someone finishes, set them inactive: they lose access, but their records are kept. Delete removes the account and their records for good."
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
                <div className="flex gap-2">
                  <form action={setRole.bind(null, p.id, "member")}>
                    <SubmitButton pendingText="Approving…">Approve</SubmitButton>
                  </form>
                  <form action={deleteUser.bind(null, p.id)}>
                    <SubmitButton
                      variant="dangerGhost"
                      pendingText="Rejecting…"
                      confirm={`Reject ${displayName(p)}'s request? Their account is deleted. They can sign up again later.`}
                    >
                      Reject
                    </SubmitButton>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title={`Active (${active.length})`} bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className={tableClass.table}>
            <thead>
              <tr>
                <th className={tableClass.th}>Name</th>
                <th className={tableClass.th}>Email</th>
                <th className={tableClass.th}>Role</th>
                <th className={tableClass.th}>Machines</th>
                <th className={tableClass.th}>Chemicals</th>
                <th className={tableClass.th}>Registered</th>
                <th className={tableClass.th}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {active.map((p) => (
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
                        <form action={setActive.bind(null, p.id, false)}>
                          <SubmitButton
                            variant="ghost"
                            className="!py-1 text-xs"
                            confirm={`Set ${displayName(p)} inactive? They lose access to the site, but their records are kept. Bookings they have not started yet are removed.`}
                          >
                            Set inactive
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
                      {p.id !== me.id && (
                        <form action={deleteUser.bind(null, p.id)}>
                          <SubmitButton variant="dangerGhost" className="!py-1 text-xs" confirm={deleteConfirm(p, true)}>
                            Delete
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
      </Card>

      <Card title={`Inactive (${inactive.length})`} bodyClassName="p-0">
        {inactive.length === 0 ? (
          <p className="p-5 text-sm text-slate-500">No one has been set inactive.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className={tableClass.table}>
              <thead>
                <tr>
                  <th className={tableClass.th}>Name</th>
                  <th className={tableClass.th}>Email</th>
                  <th className={tableClass.th}>Role</th>
                  <th className={tableClass.th}>Registered</th>
                  <th className={tableClass.th}>Left</th>
                  <th className={tableClass.th}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {inactive.map((p) => (
                  <tr key={p.id} className={tableClass.row}>
                    <td className={`${tableClass.td} font-medium text-slate-900`}>
                      <Link href={`/admin/users/${p.id}`} className="text-indigo-700 hover:underline">
                        {displayName(p)}
                      </Link>
                    </td>
                    <td className={tableClass.td}>{p.email}</td>
                    <td className={tableClass.td}>{roleInfo[p.role].label}</td>
                    <td className={`${tableClass.td} whitespace-nowrap`}>{formatDate(p.created_at)}</td>
                    <td className={`${tableClass.td} whitespace-nowrap`}>{formatDate(p.left_at)}</td>
                    <td className={`${tableClass.td} text-right`}>
                      <div className="flex justify-end gap-1">
                        <form action={setActive.bind(null, p.id, true)}>
                          <SubmitButton
                            variant="ghost"
                            className="!py-1 text-xs"
                            confirm={`Make ${displayName(p)} active again? They get their ${roleInfo[p.role].label.toLowerCase()} access back.`}
                          >
                            Reactivate
                          </SubmitButton>
                        </form>
                        <form action={deleteUser.bind(null, p.id)}>
                          <SubmitButton variant="dangerGhost" className="!py-1 text-xs" confirm={deleteConfirm(p, false)}>
                            Delete
                          </SubmitButton>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
