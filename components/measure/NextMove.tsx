"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Compass, Sparkles } from "lucide-react";
import { Badge, Button, Card, ErrorState, OriginBadge } from "@/components/ui";
import { postJSON, ApiError } from "@/lib/api-client";
import { fmtDateTime } from "@/lib/format";
import type { StoredRecommendation } from "@/lib/recommend";
import type { Origin } from "@/types";

const DIAL: Record<string, string> = { messaging: "Messaging", value_prop: "Value prop", channel: "Channel", icp: "ICP", none: "None" };

/** "Next move": rule fired + dial changed come from code; the wording comes from Prompt C. */
export function NextMove({ stored, updatedAt, origins, campaignId }: {
  stored: StoredRecommendation | null; updatedAt: string | null; origins: Origin[]; campaignId?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ service: string; message: string } | null>(null);

  async function run() {
    setBusy(true); setErr(null);
    try { await postJSON("/api/recommend", campaignId ? { campaignId } : {}); router.refresh(); }
    catch (e) { setErr(e instanceof ApiError ? { service: e.service, message: e.message } : { service: "App", message: String(e) }); }
    finally { setBusy(false); }
  }

  const r = stored?.result;
  return (
    <Card className="p-6" accent="var(--ink)">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Compass className="size-5 text-ink" aria-hidden />
          <h2 className="text-[19px] font-semibold text-ink">Next move</h2>
          <OriginBadge origins={origins} />
        </div>
        <Button size="sm" variant={stored ? "secondary" : "primary"} loading={busy} onClick={run}>
          <Sparkles className="size-4" />{stored ? "Recalculate" : "Get the next move"}
        </Button>
      </div>

      {err && <div className="mt-4"><ErrorState service={err.service} message={err.message} /></div>}

      {!stored ? (
        <p className="mt-3 text-[15px] text-ink-2">Rules run on our click and lead tables first; the AI only words the result. Nothing is calculated until you ask.</p>
      ) : stored.notEnoughData ? (
        <div className="mt-3 space-y-1">
          <p className="text-[22px] font-semibold text-ink">Not enough data yet</p>
          <p className="text-[15px] text-ink-2">{stored.totalClicks} tracked click{stored.totalClicks === 1 ? "" : "s"} in this view; the rules need at least 10 before recommending anything. Wait for more clicks, or add one more channel.</p>
        </div>
      ) : r ? (
        <div className="mt-4 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
          <div className="space-y-3">
            <p className="text-[15px] text-ink-2">{r.headline}</p>
            <p className="text-[22px] leading-snug font-semibold text-ink text-pretty">{r.next_move}</p>
            <p className="text-[15px] text-ink-2">{r.why}</p>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 self-start rounded-lg border border-line bg-surface-2 p-4 text-[14px]">
            <dt className="text-ink-3">Rule fired</dt><dd className="font-medium text-ink">{stored.fired ? `${stored.fired.rule} (${stored.fired.detail})` : "No rule fired"}</dd>
            <dt className="text-ink-3">Dial changed</dt><dd><Badge>{DIAL[r.dial_changed] ?? r.dial_changed}</Badge></dd>
            <dt className="text-ink-3">Test next</dt><dd className="text-ink">{r.what_to_test_next}</dd>
            <dt className="text-ink-3">Confidence</dt><dd className="text-ink capitalize">{r.confidence}</dd>
            {stored.findings.length > 1 && (<><dt className="text-ink-3">Also seen</dt><dd className="text-ink-2">{stored.findings.slice(1).map((f) => f.rule).join(" · ")}</dd></>)}
          </dl>
        </div>
      ) : null}
      {updatedAt && stored && <p className="mt-4 text-[13px] text-ink-3">Calculated {fmtDateTime(updatedAt)} on {stored.totalClicks} clicks.</p>}
    </Card>
  );
}
