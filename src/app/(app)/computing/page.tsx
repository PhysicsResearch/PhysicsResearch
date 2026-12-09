import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/ui";
import { site } from "@/lib/config";

export const metadata: Metadata = { title: site.clusterName };

export default function ComputingPage() {
  return (
    <div className="max-w-3xl">
      <PageHeader title={site.clusterName} description={site.clusterDescription} />
      <Card>
        <p className="text-sm text-slate-700">
          This section is coming soon. Planned content: how to get an account, connecting and submitting jobs, available
          hardware and software, storage and fair-use rules, and support contacts.
        </p>
      </Card>
    </div>
  );
}
