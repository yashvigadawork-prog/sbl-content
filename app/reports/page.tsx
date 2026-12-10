import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { Builder } from "@/components/report/Builder";
import { Deck } from "@/components/report/Deck";
import { configToParams, parseConfig } from "@/lib/report/config";
import { buildReport } from "@/lib/report/data";
import { reportEmail } from "@/lib/report/email";
import { baseUrl } from "@/lib/links";
import { getOriginFilter, listCampaignsLite } from "@/lib/state";
import { cn } from "@/lib/cn";

export const dynamic = "force-dynamic";

// One 16:9 slide per printed page; app chrome is hidden by print:hidden on the shell.
const PRINT_CSS = `@page { size: 13.333in 7.5in; margin: 0; }
@media print { html, body { background: #fff !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; } main { padding: 0 !important; max-width: none !important; } }`;

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const config = parseConfig(sp, await getOriginFilter());
  const emailMode = sp.email === "1";
  const [d, campaigns] = await Promise.all([buildReport(config), listCampaignsLite()]);
  const q = configToParams(config);
  q.delete("origin");
  const email = emailMode ? reportEmail(d, baseUrl()) : null;

  return (
    <>
      <style>{PRINT_CSS}</style>
      <div className="print:hidden">
        <PageHeader title="Reports" description="Pick the audience, period, campaign, data and sections; the deck rebuilds from our tables as you change them." />
      </div>
      <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)] print:block">
        <Builder d={d} campaigns={campaigns} emailMode={emailMode} stakeholderSet={!!process.env.STAKEHOLDER_EMAIL_TO} />
        <div className="min-w-0 space-y-4">
          <nav className="flex gap-1 print:hidden" aria-label="Report view">
            {[["Deck", `/reports?${q}`, !emailMode], ["Stakeholder email", `/reports?${q}&email=1`, emailMode]].map(([l, href, on]) => (
              <Link key={l as string} href={href as string} scroll={false} aria-current={on ? "page" : undefined}
                className={cn("h-9 rounded-lg px-3.5 inline-flex items-center text-[14px] font-medium", on ? "bg-ink text-on-ink" : "text-ink-2 hover:bg-surface-2")}>{l}</Link>
            ))}
          </nav>
          {email ? (
            <div className="space-y-2">
              <p className="text-[14px] text-ink-2"><span className="text-ink-3">Subject:</span> {email.subject}</p>
              <iframe title="Stakeholder email preview" srcDoc={email.html} sandbox="" className="h-[760px] w-full rounded-xl border border-line bg-white" />
            </div>
          ) : (
            <Deck d={d} />
          )}
        </div>
      </div>
    </>
  );
}
