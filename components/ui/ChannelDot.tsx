import { channelColor, CHANNEL_LABEL, ASSET_LABEL } from "@/lib/channels";
import type { AssetChannel, PlanChannel } from "@/types";
import { cn } from "@/lib/cn";

export function ChannelDot({ channel, size = 10, className }: { channel: PlanChannel | AssetChannel; size?: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("inline-block shrink-0 rounded-full", className)}
      style={{ width: size, height: size, background: channelColor(channel).color }}
    />
  );
}

export function ChannelLabel({ channel, className }: { channel: PlanChannel | AssetChannel; className?: string }) {
  const label = (CHANNEL_LABEL as Record<string, string>)[channel] ?? (ASSET_LABEL as Record<string, string>)[channel] ?? channel;
  return (
    <span className={cn("inline-flex items-center gap-2 font-medium text-ink", className)}>
      <ChannelDot channel={channel} />
      {label}
    </span>
  );
}
