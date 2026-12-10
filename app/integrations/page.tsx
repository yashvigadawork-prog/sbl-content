import Link from "next/link";
import { CircleCheck, CircleDashed, CircleAlert, CircleMinus } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Card, buttonClasses } from "@/components/ui";
import { getIntegrationStatus, type Health } from "@/lib/integrations";
import { fmtDateTime } from "@/lib/format";
import { cn } from "@/lib/cn";

export const dynamic = "force-dynamic";

const HEALTH: Record<Health, { label: string; Icon: typeof CircleCheck; cls: string }> = {
  connected: { label: "Connected", Icon: CircleCheck, cls: "text-ok" },
  missing: { label: "Not connected", Icon: CircleDashed, cls: "text-ink-3" },
  erroring: { label: "Error", Icon: CircleAlert, cls: "text-danger" },
  optional: { label: "Optional, not set", Icon: CircleMinus, cls: "text-ink-3" },
};

export default async function IntegrationsPage({ searchParams }: { searchParams: Promise<{ refresh?: string }> }) {
  const { refresh } = await searchParams;
  const { services, cachedAt } = await getIntegrationStatus(refresh === "1");
  const connected = services.filter((s) => s.health === "connected").length;
  return (
    <>
      <PageHeader
        title="Integrations"
        description={<>Each service is checked with a light test call. {connected} of {services.length} connected.{cachedAt && <> Cached result from {fmtDateTime(cachedAt)}.</>}</>}
        action={<Link href="/integrations?refresh=1" className={buttonClasses()}>Re-check now</Link>}
      />
      <Card className="divide-y divide-line overflow-hidden">
        {services.map((s) => {
          const h = HEALTH[s.health];
          return (
            <div key={s.key} className="grid grid-cols-1 md:grid-cols-[15rem_11rem_1fr] gap-x-6 gap-y-1 px-5 py-4 items-start">
              <div>
                <p className="text-[16px] font-semibold text-ink">{s.name}</p>
                <p className="text-[13.5px] text-ink-3">{s.role}</p>
              </div>
              <p className={cn("inline-flex items-center gap-1.5 text-[15px] font-medium", h.cls)}>
                <h.Icon className="size-4" aria-hidden />{h.label}
              </p>
              <div className="min-w-0">
                <p className={cn("text-[14.5px] break-words", s.health === "erroring" ? "text-danger" : "text-ink-2")}>{s.detail}</p>
                <p className="text-[13px] text-ink-3 mt-0.5">{s.envVars.join(" · ")}</p>
              </div>
            </div>
          );
        })}
      </Card>
      <p className="mt-6 text-[14px] text-ink-3 max-w-[75ch]">
        Buffer can&apos;t read or reply to comments or DMs, and LinkedIn, X and Instagram don&apos;t offer free read access, so comments and DMs in this app are sample data. Live form and email-reply leads are real.
      </p>
    </>
  );
}
