import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { getCampaign, getCampaignProgress } from "@/lib/queries";
import { hasDb } from "@/lib/db";
import { ErrorState } from "@/components/ui";
import { CampaignStepper } from "@/components/plan/CampaignStepper";
import { personaLabel } from "@/lib/ui-options";

export default async function CampaignLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!hasDb()) return <ErrorState service="Neon Postgres" message="DATABASE_URL is not set, so campaigns can't load. Add it in .env.local / Vercel." />;
  const campaign = await getCampaign(id);
  if (!campaign) notFound();
  const p = await getCampaignProgress(id);
  const completed = [p.scores > 0 && "plan", p.assets > 0 && "content", p.out > 0 && "calendar"].filter(Boolean) as ("plan" | "content" | "calendar")[];
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-[30px] font-bold tracking-[-0.02em] text-ink text-balance max-w-[40ch]">{campaign.title ?? "Untitled campaign"}</h1>
        <p className="text-[14.5px] text-ink-2 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>For {personaLabel(campaign.persona)}</span>
          <span className="text-ink-3">Objective: {campaign.objective}</span>
          {campaign.source_kind === "inspired" && <span className="text-ink-3">From Inspire me</span>}
          {campaign.source_url && (
            <a href={campaign.source_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-ink-2 underline hover:text-ink">
              Original <ExternalLink className="size-3.5" aria-hidden />
            </a>
          )}
        </p>
      </div>
      <div className="mb-8 max-w-3xl"><CampaignStepper campaignId={id} completed={completed} /></div>
      {children}
    </div>
  );
}
