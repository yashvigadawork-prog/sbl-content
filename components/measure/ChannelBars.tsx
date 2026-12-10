import { channelColor, CHANNEL_LABEL } from "@/lib/channels";
import type { AnalyticsChannel } from "@/types";

/** Horizontal bars, one per channel, in the channel's hue. The title on each row carries the live/sample split. */
export function ChannelBars({ rows, format, empty = "No data in this view" }: {
  rows: { channel: AnalyticsChannel; value: number; live: number; sample: number }[];
  format: (n: number) => string; empty?: string;
}) {
  const max = Math.max(...rows.map((r) => r.value), 0);
  if (max === 0) return <p className="text-[14px] text-ink-3">{empty}</p>;
  return (
    <ul className="space-y-2.5">
      {[...rows].sort((a, b) => b.value - a.value).map((r) => (
        <li key={r.channel} className="grid grid-cols-[8.5rem_1fr_5.5rem] items-center gap-3" title={`${format(r.live)} live · ${format(r.sample)} sample`}>
          <span className="truncate text-[14px] text-ink-2">{CHANNEL_LABEL[r.channel]}</span>
          <span className="h-2.5 rounded-full bg-sunken overflow-hidden">
            <span className="block h-full rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: channelColor(r.channel).color }} />
          </span>
          <span className="text-right text-[14px] font-medium text-ink tnum">{format(r.value)}</span>
        </li>
      ))}
    </ul>
  );
}
