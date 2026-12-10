"use client";
import { usePathname } from "next/navigation";
import { Stepper, CAMPAIGN_STEPS, type CampaignStep } from "@/components/ui/Stepper";

export function CampaignStepper({ campaignId, completed }: { campaignId: string; completed: CampaignStep[] }) {
  const seg = usePathname().split("/").pop() as CampaignStep;
  return <Stepper campaignId={campaignId} current={CAMPAIGN_STEPS.includes(seg) ? seg : "plan"} completed={completed} />;
}
