import { FolderOpen } from "lucide-react";
import { EmptyState } from "@/components/ui";
import { PageHeader } from "@/components/PageHeader";

export default function Page() {
  return (
    <>
      <PageHeader title="Campaigns" description="Every campaign, newest first." />
      <EmptyState icon={FolderOpen} title="This screen arrives in Stage 1" body="The navigation is in place so the flow reads end to end. Nothing on this page is data yet." />
    </>
  );
}
