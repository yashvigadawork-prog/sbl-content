import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "@/lib/db";
import { getCampaign } from "@/lib/queries";
import { createLiveLead } from "@/lib/leads";
import { hasSyncSecret } from "@/lib/sync";

export const maxDuration = 60;

// INTEGRATIONS §4: the payload scripts/apps-script.gs sends.
const Body = z.object({
  messageId: z.string().min(1), threadId: z.string().optional(), from: z.string().trim().toLowerCase().email(), name: z.string().optional().default(""),
  subject: z.string().optional().default(""), snippet: z.string().optional().default(""), date: z.string().optional(), ref: z.string().regex(/^SBL-[A-Za-z0-9_-]+$/),
});

export async function POST(req: Request) {
  if (!hasSyncSecret(req)) return NextResponse.json({ error: "Missing or wrong x-sync-secret", service: "Sync" }, { status: 401 });
  const p = Body.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message ?? "Invalid payload", service: "Email ingest" }, { status: 400 });
  const b = p.data;

  // Dedupe on messageId: the first insert wins, repeats are acknowledged so the script marks them seen.
  const claimed = await sql`insert into app_state (key, value) values (${"email_msg:" + b.messageId}, ${JSON.stringify({ ref: b.ref })})
    on conflict (key) do nothing returning key`;
  if (!claimed.length) return NextResponse.json({ ok: true, duplicate: true });

  const code = b.ref.slice(4);
  const [link] = await sql`select asset_id, campaign_id, channel from links where code = ${code}`;
  const campaign = link?.campaign_id ? await getCampaign(link.campaign_id as string) : null;
  if (!link || !campaign) return NextResponse.json({ ok: true, skipped: `No tracking link ${b.ref} in this app` });

  const date = b.date && !Number.isNaN(Date.parse(b.date)) ? new Date(b.date).toISOString() : undefined;
  const result = await createLiveLead({
    campaign, code, assetId: link.asset_id as string, channel: (link.channel as string) ?? "email", source: "email_reply",
    name: b.name || null, email: b.from, message: [b.subject, b.snippet].filter(Boolean).join("\n\n").slice(0, 1000), createdAt: date,
  });
  return NextResponse.json(result);
}
