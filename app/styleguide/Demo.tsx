"use client";
import { useState } from "react";
import { Inbox } from "lucide-react";
import {
  Button, Card, CardHeader, Badge, OriginBadge, StatusChip, TierChip, CheckFlag, ChannelLabel, Stat, EmptyState,
  ErrorState, Skeleton, SkeletonCard, Segmented, Tabs, ScoreBar, PipelineSteps, Stepper, type PipelineStep,
} from "@/components/ui";
import { PLAN_CHANNELS, channelColor } from "@/lib/channels";
import type { EffortTier } from "@/types";

const FACTORS = ["ICP fit", "Historic ROI", "Industry gap", "Trend", "Competitor", "Cost"];
const DEMO_SCORES = [82, 64, 55, 48, 70, 90];

export function StyleguideDemo() {
  const [effort, setEffort] = useState<EffortTier>("standard");
  const [tab, setTab] = useState<"form" | "email_reply" | "comment" | "dm">("form");
  const [run, setRun] = useState(0);
  const steps: PipelineStep[] = [
    { id: "a", label: "Analysing content", state: "done" },
    { id: "b", label: "Scoring 8 channels", state: "running" },
    { id: "c", label: "Writing assets", state: "pending" },
    { id: "d", label: "Gemini rate-limited", state: "error", detail: "Fell back to Groq" },
  ];

  return (
    <div className="flex flex-col gap-10">
      <Section title="Channel colours" note="Hue means channel, everywhere: cards, calendar, charts, deck.">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {PLAN_CHANNELS.map((c) => (
            <Card key={c} accent={channelColor(c).color} className="px-4 py-3"><ChannelLabel channel={c} /></Card>
          ))}
        </div>
      </Section>

      <Section title="Tier, status, origin, alerts" note="Tier is fill style, status is icon, sample is hatched, red/green only for alerts.">
        <div className="flex flex-wrap items-center gap-3">
          <TierChip tier="primary" /><TierChip tier="secondary" /><TierChip tier="experimental" />
          <span className="w-px h-6 bg-line" />
          {(["draft", "approved", "scheduled", "sent", "rejected"] as const).map((s) => <StatusChip key={s} status={s} />)}
          <span className="w-px h-6 bg-line" />
          <Badge variant="live" /><Badge variant="sample" /><OriginBadge origins={["live", "sample"]} split={{ live: 12, sample: 48 }} />
          <span className="w-px h-6 bg-line" />
          <CheckFlag ok>Checks passed</CheckFlag><CheckFlag ok={false}>Unverified claim: “3x replies”</CheckFlag>
        </div>
      </Section>

      <Section title="Buttons and controls">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary">Approve</Button><Button>Edit</Button><Button variant="ghost">Regenerate</Button>
          <Button variant="danger">Reject</Button><Button variant="primary" loading>Scheduling…</Button><Button disabled>Disabled</Button>
        </div>
        <div className="flex flex-wrap items-center gap-4 mt-4">
          <Segmented<EffortTier> label="Effort" value={effort} onChange={setEffort} options={[
            { value: "lean", label: "Lean" }, { value: "standard", label: "Standard" }, { value: "aggressive", label: "Aggressive" },
          ]} />
        </div>
        <Tabs className="mt-4" value={tab} onChange={setTab} items={[
          { value: "form", label: "Form", count: 24 }, { value: "email_reply", label: "Email reply", count: 15 },
          { value: "comment", label: "Comment", count: 15 }, { value: "dm", label: "DM", count: 6 },
        ]} />
      </Section>

      <Section title="Stats" note="Projector scale: headline numbers 42px, formula on hover.">
        <Card className="grid grid-cols-1 md:grid-cols-3 gap-8 p-6">
          <Stat label="Clicks" value="412" origins={["sample"]} formula="Count of rows in clicks" />
          <Stat label="Leads" value="7" origins={["live"]} note="Form + email reply" />
          <Stat label="Cost per lead" value="$31.40" origins={["live", "sample"]} split={{ live: 2, sample: 58 }} formula="monthly cost ÷ leads" />
        </Card>
      </Section>

      <Section title="Score bars" note="Values here are styleguide placeholders, not data.">
        <Card accent={channelColor("email").color} className="p-5 max-w-lg" key={run}>
          <div className="flex items-center justify-between mb-4">
            <ChannelLabel channel="email" className="text-[16px]" /><TierChip tier="primary" />
          </div>
          <div className="flex flex-col gap-2.5">
            {FACTORS.map((f, i) => <ScoreBar key={f} label={f} value={DEMO_SCORES[i]} index={i} color={channelColor("email").color} explain={`${f}: 0–100`} noData={i === 3} />)}
          </div>
          <Button size="sm" variant="ghost" className="mt-4" onClick={() => setRun((r) => r + 1)}>Replay fill</Button>
        </Card>
      </Section>

      <Section title="Pipeline steps and stepper">
        <div className="grid md:grid-cols-2 gap-6">
          <Card className="p-5"><PipelineSteps steps={steps} /></Card>
          <Card className="p-5 pt-6"><Stepper campaignId="00000000-0000-0000-0000-000000000000" current="content" completed={["plan"]} /></Card>
        </div>
      </Section>

      <Section title="Empty, loading, error">
        <div className="grid md:grid-cols-3 gap-4">
          <EmptyState icon={Inbox} title="No leads yet" body="Share a tracking link, or load sample data." action={<Button size="sm">Load sample data</Button>} />
          <div className="flex flex-col gap-3"><SkeletonCard /><Skeleton className="h-10 w-full" /></div>
          <ErrorState service="Buffer" message="Buffer rejected this post: channel is not connected." action={<Button size="sm">Retry</Button>} />
        </div>
      </Section>

      <Section title="Card">
        <Card className="max-w-lg"><CardHeader title="Next move" description="Rule that fired: one channel brings most leads" action={<Badge variant="sample" />} />
          <p className="px-5 pb-5 text-[15px] text-ink-2">Card body text sits at 15px for projector legibility.</p>
        </Card>
      </Section>
    </div>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-[19px] font-semibold text-ink">{title}</h2>
      {note && <p className="text-[14px] text-ink-3 mt-0.5 mb-4">{note}</p>}
      {!note && <div className="mb-4" />}
      {children}
    </section>
  );
}
