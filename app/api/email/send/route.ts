import { NextResponse } from "next/server";
import { z } from "zod";
import nodemailer from "nodemailer";
import { sql } from "@/lib/db";
import { getCampaign } from "@/lib/queries";
import { emailHtml, emailText } from "@/lib/email";
import type { Asset } from "@/types";

export const maxDuration = 60;

/** Recipients are picked by key, never typed: mail only ever goes to our own inboxes (INTEGRATIONS §3). */
const RECIPIENTS = { self: "GMAIL_USER", test: "TEST_EMAIL_TO", stakeholder: "STAKEHOLDER_EMAIL_TO" } as const;

const Body = z.object({
  assetId: z.string().uuid(),
  to: z.enum(["self", "test", "stakeholder"]),
  subjectIndex: z.number().int().min(0).max(2).default(0),
});

const err = (error: string, status = 400, service = "App") => NextResponse.json({ error, service }, { status });

export async function POST(req: Request) {
  const p = Body.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return err("assetId and a recipient (self, test or stakeholder) are required");
  const { assetId, to, subjectIndex } = p.data;
  const [a] = (await sql`select * from assets where id = ${assetId}`) as unknown as Asset[];
  if (!a) return err("Asset not found", 404);
  if (!a.channel.startsWith("email_")) return err("Only email assets are sent through Gmail");
  if (!["approved", "scheduled", "sent"].includes(a.status)) return err("Approve the email before sending it", 409);
  const address = process.env[RECIPIENTS[to]];
  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) return err("GMAIL_USER / GMAIL_APP_PASSWORD are not set on this server", 503, "Gmail");
  if (!address) return err(`${RECIPIENTS[to]} is not set on this server`, 503, "Gmail");

  // The Ref code is the main tracking link's code, so a reply can be matched back to this email (Stage 5 ingest).
  const mainUrl = (a.meta.links as Record<string, string> | undefined)?.main_cta;
  const code = mainUrl?.split("/r/")[1] ?? null;
  if (!code) return err("This email has no tracking link yet. Approve it again to create one.", 409);
  const c = await getCampaign(a.campaign_id);
  const parts = { body: a.body, meta: a.meta, source_url: c?.source_url };
  const subject = a.subject_lines?.[subjectIndex]?.text ?? a.title ?? "SBL.so";

  try {
    const t = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD } });
    const info = await t.sendMail({
      from: `"Shubham at SBL.so (demo)" <${process.env.GMAIL_USER}>`,
      to: address,
      subject,
      text: emailText(parts, code),
      html: emailHtml(parts, code),
      headers: { "X-SBL-Ref": `SBL-${code}` },
    });
    if (!info.accepted?.length) return err(`Gmail did not accept the message: ${info.response}`, 502, "Gmail");
    const sends = [...((a.meta.sends as unknown[]) ?? []), { to, subject, messageId: info.messageId, at: new Date().toISOString() }];
    await sql`update assets set status = 'sent', sent_at = now(), meta = ${JSON.stringify({ ...a.meta, sends })} where id = ${assetId}`;
    return NextResponse.json({ ok: true, status: "sent", to, ref: `SBL-${code}`, messageId: info.messageId });
  } catch (e) {
    return err(e instanceof Error ? e.message : String(e), 502, "Gmail");
  }
}
