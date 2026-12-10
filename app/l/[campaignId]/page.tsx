import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getCampaign } from "@/lib/queries";
import { LeadForm } from "@/components/leads/LeadForm";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "SBL.so: talk to the team" };

/** Public lead form. AppShell skips its chrome here (middleware sets x-public-page). */
export default async function LeadPage({ params, searchParams }: { params: Promise<{ campaignId: string }>; searchParams: Promise<{ code?: string }> }) {
  const { campaignId } = await params;
  const { code } = await searchParams;
  const c = /^[0-9a-f-]{36}$/.test(campaignId) ? await getCampaign(campaignId) : null;
  if (!c) notFound();
  const a = c.analysis as { title?: string; summary?: string } | null;
  return (
    <div className="min-h-dvh bg-bg px-5 py-12 sm:py-20">
      <div className="mx-auto max-w-[520px]">
        <p className="text-[14px] font-semibold tracking-tight text-ink">SBL.so</p>
        <h1 className="mt-6 text-[30px] font-semibold leading-tight tracking-tight text-ink text-balance">{a?.title ?? c.title}</h1>
        {a?.summary && <p className="mt-3 text-[16px] leading-relaxed text-ink-2 text-pretty">{a.summary}</p>}
        <p className="mt-6 text-[15px] text-ink-2">Want this working for your outreach? Leave your details and Shubham&apos;s team will reply by email.</p>
        <LeadForm campaignId={c.id} code={code ?? null} />
        {c.source_url && <p className="mt-8 text-[13px] text-ink-3">Read the original: <a href={c.source_url} className="underline underline-offset-2">{c.source_url.replace(/^https?:\/\//, "")}</a></p>}
      </div>
    </div>
  );
}
