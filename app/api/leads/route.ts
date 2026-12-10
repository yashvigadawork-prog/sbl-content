import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "@/lib/db";
import { getCampaign } from "@/lib/queries";
import { createLiveLead } from "@/lib/leads";

export const maxDuration = 60;

const Body = z.object({
  campaignId: z.string().uuid(),
  code: z.string().max(20).optional(),
  name: z.string().trim().min(1, "Please add your name").max(120),
  email: z.string().trim().toLowerCase().email("Please use a valid email"),
  company: z.string().trim().max(160).optional(),
  message: z.string().trim().max(1000).optional(),
  website: z.string().max(0).optional(), // honeypot: real people leave it empty
});

/** Public lead form → leads (source_type 'form', origin 'live') → persona + ICP score → HubSpot contact + deal. */
export async function POST(req: Request) {
  const p = Body.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: p.error.issues[0]?.message ?? "Invalid form", service: "Form" }, { status: 400 });
  const b = p.data;
  const c = await getCampaign(b.campaignId);
  if (!c) return NextResponse.json({ error: "This form's campaign no longer exists", service: "Form" }, { status: 404 });

  // The tracking code ties the lead to the asset and channel that brought it in.
  const [link] = b.code ? await sql`select asset_id, channel from links where code = ${b.code} and campaign_id = ${c.id}` : [];
  const result = await createLiveLead({
    campaign: c, code: link ? b.code! : null, assetId: (link?.asset_id as string) ?? null, channel: (link?.channel as string) ?? null,
    source: "form", name: b.name, email: b.email, company: b.company, message: b.message,
  });
  return NextResponse.json(result);
}
