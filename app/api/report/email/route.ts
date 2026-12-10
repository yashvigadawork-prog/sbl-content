import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { baseUrl } from "@/lib/links";
import { MailError, sendMail } from "@/lib/mail";
import { parseConfig } from "@/lib/report/config";
import { buildReport } from "@/lib/report/data";
import { reportEmail } from "@/lib/report/email";
import { getOriginFilter } from "@/lib/state";

export const maxDuration = 60;

/** Sends the HTML summary for the builder's current config. The recipient is fixed: STAKEHOLDER_EMAIL_TO only. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Record<string, string>;
  const config = parseConfig(body, await getOriginFilter());
  try {
    const m = reportEmail(await buildReport(config), baseUrl());
    const { messageId } = await sendMail({ to: "stakeholder", ...m });
    await sql`insert into reports (config) values (${JSON.stringify({ ...config, emailed: { messageId, at: new Date().toISOString() } })})`;
    return NextResponse.json({ ok: true, to: "stakeholder", subject: m.subject, messageId });
  } catch (e) {
    const status = e instanceof MailError ? e.status : 502;
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e), service: "Gmail" }, { status });
  }
}
