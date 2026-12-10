import { ChartNoAxesColumn } from "lucide-react";
import { EmptyState } from "@/components/ui";
import { PageHeader } from "@/components/PageHeader";

export default function Page() {
  return (
    <>
      <PageHeader title="Dashboard" description="Reach → Engagement → Leads → Pipeline → Cost-benefit." />
      <EmptyState icon={ChartNoAxesColumn} title="This screen arrives in Stage 5" body="The navigation is in place so the flow reads end to end. Nothing on this page is data yet." />
    </>
  );
}
