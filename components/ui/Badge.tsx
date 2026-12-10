import { Check, Clock, PencilLine, Send, X as XIcon, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/cn";
import type { AssetStatus, Origin, Tier } from "@/types";

type BadgeVariant = "neutral" | "live" | "sample" | "danger" | "ok";

/** Live = solid badge with a softly pulsing dot. Sample = hatched grey with "Sample" (DESIGN_SPEC §3). */
export function Badge({ variant = "neutral", children, className, title }: {
  variant?: BadgeVariant; children?: React.ReactNode; className?: string; title?: string;
}) {
  if (variant === "live") {
    return (
      <span title={title ?? "Live data from our own tables"} className={cn("inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 h-6 px-2 rounded-md bg-ink text-on-ink text-[12.5px] font-medium tnum", className)}>
        <span className="live-dot size-1.5 rounded-full bg-on-ink" aria-hidden />
        {children ?? "Live"}
      </span>
    );
  }
  if (variant === "sample") {
    return (
      <span title={title ?? "Sample data, generated for the demo"} className={cn("relative inline-flex shrink-0 whitespace-nowrap items-center h-6 px-2 rounded-md border border-line-strong text-ink-2 text-[12.5px] font-medium overflow-hidden", className)}>
        <span className="hatch absolute inset-0 opacity-70" aria-hidden />
        <span className="relative rounded-sm bg-surface/85 px-1">{children ?? "Sample"}</span>
      </span>
    );
  }
  const tone =
    variant === "danger" ? "border-danger/60 text-danger bg-danger-tint"
    : variant === "ok" ? "border-ok/40 text-ok bg-ok-tint"
    : "border-line text-ink-2 bg-surface-2";
  return (
    <span title={title} className={cn("inline-flex items-center gap-1 h-6 px-2 rounded-md border text-[12.5px] font-medium", tone, className)}>
      {children}
    </span>
  );
}

/** Shows which origins a number contains. With "all" and a split, the title carries "12 live · 48 sample". */
export function OriginBadge({ origins, split }: { origins: Origin[]; split?: { live: number; sample: number } }) {
  const hasLive = origins.includes("live");
  const hasSample = origins.includes("sample");
  const title = split ? `${split.live} live · ${split.sample} sample` : undefined;
  if (hasSample) return <Badge variant="sample" title={title}>{hasLive ? "Live + sample" : "Sample"}</Badge>;
  return <Badge variant="live" title={title} />;
}

const STATUS: Record<AssetStatus, { label: string; Icon: typeof Check }> = {
  draft: { label: "Draft", Icon: PencilLine },
  approved: { label: "Approved", Icon: Check },
  scheduled: { label: "Scheduled", Icon: Clock },
  sent: { label: "Sent", Icon: Send },
  published: { label: "Published", Icon: Send },
  rejected: { label: "Rejected", Icon: XIcon },
};

/** Status = icon + neutral chip (colour is reserved for channels and alerts). */
export function StatusChip({ status }: { status: AssetStatus }) {
  const { label, Icon } = STATUS[status];
  return (
    <span className="inline-flex items-center gap-1.5 h-6 px-2 rounded-md bg-sunken text-ink-2 text-[12.5px] font-medium">
      <Icon className="size-3.5" aria-hidden />
      {label}
    </span>
  );
}

const TIER_LABEL: Record<Tier, string> = { primary: "Primary", secondary: "Secondary", experimental: "Experimental" };

/** Tier = fill style, never hue. */
export function TierChip({ tier, className }: { tier: Tier; className?: string }) {
  return (
    <span className={cn("inline-flex items-center h-6 px-2.5 rounded-full text-[12.5px] font-semibold", `tier-${tier}`, className)}>
      {TIER_LABEL[tier]}
    </span>
  );
}

/** Alerts are the only red/green. */
export function CheckFlag({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return ok ? (
    <span className="inline-flex items-center gap-1 text-[13px] text-ok"><Check className="size-3.5" aria-hidden />{children}</span>
  ) : (
    <span className="inline-flex items-center gap-1 h-6 px-2 rounded-md border border-danger/70 text-danger text-[13px] font-medium">
      <AlertTriangle className="size-3.5" aria-hidden />{children}
    </span>
  );
}
