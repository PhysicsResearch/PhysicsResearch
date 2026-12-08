import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { Badge, Card, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { NameForm, PasswordForm } from "./account-forms";

export const metadata: Metadata = { title: "Your account" };

const roleLabel = { pending: "Waiting for approval", member: "Member", admin: "Administrator" } as const;

export default async function AccountPage({ searchParams }: PageProps<"/account">) {
  const profile = await requireUser();
  const { reset } = await searchParams;

  return (
    <>
      <SiteHeader profile={profile} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <PageHeader
          title="Your account"
          description={profile.email}
          badge={<Badge tone={profile.role === "pending" ? "amber" : "blue"}>{roleLabel[profile.role]}</Badge>}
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
      </main>
    </>
  );
}
