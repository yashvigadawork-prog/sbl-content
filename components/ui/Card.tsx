import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

/** A surface. `accent` paints a channel colour across the top edge (DESIGN_SPEC §3: card top border). */
export function Card({ className, accent, style, ...rest }: HTMLAttributes<HTMLDivElement> & { accent?: string }) {
  return (
    <div
      className={cn("relative bg-surface border border-line rounded-xl shadow-1", accent && "border-t-[3px]", className)}
      style={accent ? { borderTopColor: accent, ...style } : style}
      {...rest}
    />
  );
}

export function CardHeader({ title, description, action, className }: {
  title: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode; className?: string;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-4 px-5 pt-4 pb-3", className)}>
      <div className="min-w-0">
        <h3 className="text-[16px] font-semibold leading-snug text-ink">{title}</h3>
        {description && <p className="mt-0.5 text-[14px] text-ink-3">{description}</p>}
      </div>
      {action}
    </div>
  );
}
