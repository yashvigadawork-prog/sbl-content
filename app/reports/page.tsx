import { Presentation } from "lucide-react";
import { EmptyState } from "@/components/ui";
import { PageHeader } from "@/components/PageHeader";

export default function Page() {
  return (
    <>
      <PageHeader title="Reports" description="Build a deck and email stakeholders." />
      <EmptyState icon={Presentation} title="This screen arrives in Stage 6" body="The navigation is in place so the flow reads end to end. Nothing on this page is data yet." />
    </>
  );
}
