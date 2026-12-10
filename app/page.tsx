import { Suspense } from "react";
import { PageHeader } from "@/components/PageHeader";
import { CreateCampaign } from "@/components/create/CreateCampaign";

export default function Home() {
  return (
    <>
      <PageHeader title="New campaign" description="Turn one piece of SBL.so content into a scored channel plan, ready-to-post assets and tracked leads." />
      <Suspense>
        <CreateCampaign />
      </Suspense>
    </>
  );
}
