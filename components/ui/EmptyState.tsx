import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

export function EmptyState({ icon: Icon, title, body, action, className }: {
  icon?: LucideIcon; title: string; body?: React.ReactNode; action?: React.ReactNode; className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center text-center gap-3 px-6 py-14 rounded-xl border border-dashed border-line-strong bg-surface-2", className)}>
      {Icon && <Icon className="size-6 text-ink-3" aria-hidden strokeWidth={1.75} />}
      <h3 className="text-[17px] font-semibold text-ink text-balance">{title}</h3>
      {body && <p className="max-w-[52ch] text-[15px] text-ink-2 text-pretty">{body}</p>}
      {action && <div className="mt-1 flex gap-2">{action}</div>}
    </div>
  );
}

/** Errors name the failing service and the recovery (DESIGN_SPEC §7). */
export function ErrorState({ service, message, action }: { service: string; message: string; action?: React.ReactNode }) {
  return (
    <div role="alert" className="flex items-start justify-between gap-4 rounded-xl border border-danger/60 bg-danger-tint px-5 py-4">
      <div>
        <p className="text-[15px] font-semibold text-danger">{service} failed</p>
        <p className="mt-0.5 text-[14.5px] text-ink">{message}</p>
      </div>
      {action}
    </div>
  );
}
