import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Tracking redirect (CONTRACT): log the click, then send the visitor on with all 4 UTM parameters. */
export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const rows = await sql`select code, channel, destination_url, utm from links where code = ${code}`.catch(() => []);
  const link = rows[0] as { code: string; channel: string; destination_url: string; utm: Record<string, string> } | undefined;
  if (!link) return NextResponse.redirect("https://sbl.so/", 302);
  const ua = req.headers.get("user-agent") ?? "";
  // Link-preview bots (Slack, LinkedIn, X unfurls) aren't people: redirect them without counting a click.
  if (!/bot|crawler|spider|preview|facebookexternalhit|slackbot|linkedinbot|twitterbot|embedly/i.test(ua)) {
    await sql`insert into clicks (code, channel, user_agent, referrer, origin) values (${code}, ${link.channel}, ${ua.slice(0, 300)}, ${req.headers.get("referer")}, 'live')`.catch(() => {});
  }
  const dest = new URL(link.destination_url);
  for (const [k, v] of Object.entries(link.utm ?? {})) dest.searchParams.set(k, v);
  return NextResponse.redirect(dest.toString(), 302);
}
