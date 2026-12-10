import { PenLine } from "lucide-react";
import { EmptyState } from "@/components/ui";
import { PageHeader } from "@/components/PageHeader";

export default function Home() {
  return (
    <>
      <PageHeader title="New campaign" description="Paste a guide or a URL, or let live trend signals inspire one." />
      <EmptyState icon={PenLine} title="Campaign creation arrives in Stage 1" body="Paste text or a URL, pick persona, objective and effort, or use Inspire me." />
    </>
  );
}
