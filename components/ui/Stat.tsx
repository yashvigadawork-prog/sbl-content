import { OriginBadge } from "./Badge";
import type { Origin } from "@/types";

/** A headline number (≥40px for the projector) with its label, origin badge and formula on hover. */
export function Stat({ label, value, origins, formula, note, split }: {
  label: string; value: React.ReactNode; origins: Origin[]; formula?: string; note?: React.ReactNode;
  split?: { live: number; sample: number };
}) {
  return (
    <div className="flex flex-col gap-2 min-w-0" title={formula}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[14px] font-medium text-ink-2">{label}</span>
        <OriginBadge origins={origins} split={split} />
      </div>
      <span className="text-[42px] leading-none font-semibold tracking-[-0.02em] text-ink tnum">{value}</span>
      {(note || formula) && <span className="text-[13px] text-ink-3">{note ?? formula}</span>}
    </div>
  );
}
