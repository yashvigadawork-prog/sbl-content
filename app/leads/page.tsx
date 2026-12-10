import { Users } from "lucide-react";
import { EmptyState } from "@/components/ui";
import { PageHeader } from "@/components/PageHeader";

export default function Page() {
  return (
    <>
      <PageHeader title="Leads" description="Every lead, grouped by source type, synced to HubSpot." />
      <EmptyState icon={Users} title="This screen arrives in Stage 4" body="The navigation is in place so the flow reads end to end. Nothing on this page is data yet." />
    </>
  );
}
