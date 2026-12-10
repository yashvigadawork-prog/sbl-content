import Link from "next/link";
import { FolderOpen } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Card, EmptyState, ErrorState, buttonClasses } from "@/components/ui";
import { sql, hasDb } from "@/lib/db";
import { personaLabel } from "@/lib/ui-options";
import { fmtDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function CampaignsPage() {
  if (!hasDb()) return <><PageHeader title="Campaigns" /><ErrorState service="Neon Postgres" message="DATABASE_URL is not set." /></>;
  const rows = (await sql`select c.id, coalesce(c.title, 'Untitled campaign') as title, c.persona, c.effort_tier, c.source_kind, c.created_at,
      (select count(*) from assets a where a.campaign_id = c.id)::int as assets,
      (select count(*) from assets a where a.campaign_id = c.id and a.status in ('approved','scheduled','sent','published'))::int as approved
    from campaigns c order by c.created_at desc`) as { id: string; title: string; persona: string; effort_tier: string; source_kind: string; created_at: string; assets: number; approved: number }[];
  return (
    <>
      <PageHeader title="Campaigns" description="Every piece of content we've planned, newest first." action={<Link href="/" className={buttonClasses("primary")}>New campaign</Link>} />
      {rows.length === 0 ? (
        <EmptyState icon={FolderOpen} title="No campaigns yet" body="Paste a guide or pick an idea from Inspire me to start one." action={<Link href="/" className={buttonClasses("primary", "sm")}>New campaign</Link>} />
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-left">
            <thead className="bg-surface-2 text-[13.5px] text-ink-3">
              <tr><th className="px-5 py-3 font-medium">Campaign</th><th className="px-5 py-3 font-medium">Persona</th><th className="px-5 py-3 font-medium">Effort</th><th className="px-5 py-3 font-medium">Approved</th><th className="px-5 py-3 font-medium">Created</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-surface-2 transition-colors">
                  <td className="px-5 py-3.5"><Link href={`/campaigns/${r.id}/plan`} className="text-[15.5px] font-medium text-ink hover:underline">{r.title}</Link>
                    {r.title.startsWith("Sample:") && <span className="ml-2 align-middle text-[12.5px] text-ink-3">sample</span>}</td>
                  <td className="px-5 py-3.5 text-[14.5px] text-ink-2">{personaLabel(r.persona)}</td>
                  <td className="px-5 py-3.5 text-[14.5px] text-ink-2 capitalize">{r.effort_tier}</td>
                  <td className="px-5 py-3.5 text-[14.5px] text-ink-2 tnum">{r.approved} of {r.assets}</td>
                  <td className="px-5 py-3.5 text-[14px] text-ink-3 tnum">{fmtDateTime(r.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
