import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "@/lib/db";
import { getCampaign } from "@/lib/queries";
import { generateGroup, generateInput, toRow, NOT_PUBLISHED } from "@/lib/assets";
import { formatChecks, findUnverifiedNumbers } from "@/lib/checks";
import { COMPANY_MD } from "@/lib/context";
import { approveWithLinks } from "@/lib/approve";
import { LLMUnavailableError } from "@/lib/ai/llm";
import { personaLabel } from "@/lib/personas";
import type { Asset, AssetChannel } from "@/types";

export const maxDuration = 90;

const EditFields = z.object({
  title: z.string().nullable(), hook: z.string().nullable(), body: z.string().nullable(), cta: z.string().nullable(),
  caption: z.string().nullable(), hashtags: z.array(z.string()), alt_text: z.string().max(125).nullable(),
  first_comment: z.string().nullable(), best_time: z.string().nullable(), preview_text: z.string().nullable(),
  subject_lines: z.array(z.object({ text: z.string(), angle: z.string() })),
  meta: z.record(z.string(), z.unknown()),
}).partial();

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("edit"), fields: EditFields }),
  z.object({ action: z.literal("approve") }),
  z.object({ action: z.literal("reject") }),
  z.object({ action: z.literal("unapprove") }),
  z.object({ action: z.literal("regenerate"), feedback: z.string().min(1).max(2000) }),
]);

const err = (error: string, service: string, status: number, details?: string) => NextResponse.json({ error, service, details }, { status });

async function load(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const rows = await sql`select * from assets where id = ${id}`;
  return (rows[0] as unknown as Asset) ?? null;
}

/** Re-runs format and number checks after any change to the text. */
async function recheck(a: Asset, sourceText: string) {
  const checks = formatChecks({ ...a, meta: a.meta });
  const text = [a.title, a.hook, a.body, a.caption, a.first_comment, a.preview_text, a.cta, ...(a.subject_lines ?? []).map((s) => s.text),
    JSON.stringify(Object.fromEntries(Object.entries(a.meta).filter(([k]) => !NOT_PUBLISHED.has(k))))].join("\n");
  return { checks, unverified: findUnverifiedNumbers(text, sourceText, COMPANY_MD) };
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return err(parsed.error.issues[0]?.message ?? "Invalid request", "App", 400);
  const a = await load(id);
  if (!a) return err("Asset not found", "App", 404);
  const campaign = await getCampaign(a.campaign_id);
  if (!campaign) return err("Campaign not found", "App", 404);
  const body = parsed.data;
  const locked = ["scheduled", "sent", "published"].includes(a.status);

  if (body.action === "edit") {
    if (locked) return err(`This asset is ${a.status}; it can't be edited`, "App", 409);
    const f = body.fields;
    const next: Asset = { ...a, ...f, meta: f.meta ? { ...a.meta, ...f.meta } : a.meta } as Asset;
    const { checks, unverified } = await recheck(next, campaign.source_text ?? "");
    await sql`update assets set title = ${next.title}, hook = ${next.hook}, body = ${next.body}, cta = ${next.cta}, caption = ${next.caption},
      hashtags = ${JSON.stringify(next.hashtags)}, alt_text = ${next.alt_text}, first_comment = ${next.first_comment}, best_time = ${next.best_time},
      preview_text = ${next.preview_text}, subject_lines = ${JSON.stringify(next.subject_lines)}, meta = ${JSON.stringify(next.meta)},
      checks = ${JSON.stringify(checks)}, unverified_claims = ${JSON.stringify(unverified)} where id = ${id}`;
    return NextResponse.json({ ok: true, checks, unverified_claims: unverified });
  }

  if (body.action === "reject") {
    if (locked) return err(`This asset is ${a.status}; it can't be rejected`, "App", 409);
    await sql`update assets set status = 'rejected' where id = ${id}`;
    return NextResponse.json({ ok: true, status: "rejected" });
  }

  if (body.action === "unapprove") {
    if (locked) return err(`This asset is ${a.status}`, "App", 409);
    await sql`update assets set status = 'draft' where id = ${id}`;
    return NextResponse.json({ ok: true, status: "draft" });
  }

  if (body.action === "approve") {
    if (locked) return NextResponse.json({ ok: true, status: a.status });
    const links = await approveWithLinks(a, campaign.source_url);
    return NextResponse.json({ ok: true, status: "approved", links });
  }

  // regenerate: one LLM call for this single asset, keeping the previous version (last 3) in meta.history
  if (locked) return err(`This asset is ${a.status}; it can't be regenerated`, "App", 409);
  const group = a.channel.startsWith("email_") ? "email" : "social";
  try {
    const input = generateInput(campaign, [a.channel as AssetChannel], personaLabel(campaign.persona ?? "A"));
    const r = await generateGroup(group, input, body.feedback);
    const g = r.assets[0];
    if (!g) return err("The AI didn't return this asset; try different feedback", "AI", 502);
    const prev = { at: new Date().toISOString(), feedback: body.feedback, title: a.title, hook: a.hook, body: a.body, caption: a.caption, first_comment: a.first_comment, subject_lines: a.subject_lines, preview_text: a.preview_text };
    const history = [prev, ...((a.meta.history as unknown[]) ?? [])].slice(0, 3);
    const row = toRow(g, campaign.source_text ?? "", { history });
    await sql`update assets set title = ${row.title}, hook = ${row.hook}, body = ${row.body}, cta = ${row.cta}, subject_lines = ${JSON.stringify(row.subject_lines)},
      preview_text = ${row.preview_text}, caption = ${row.caption}, hashtags = ${JSON.stringify(row.hashtags)}, alt_text = ${row.alt_text},
      first_comment = ${row.first_comment}, best_time = ${row.best_time}, media = ${JSON.stringify(row.media)}, meta = ${JSON.stringify(row.meta)},
      checks = ${JSON.stringify(row.checks)}, unverified_claims = ${JSON.stringify(row.unverified_claims)}, status = 'draft' where id = ${id}`;
    return NextResponse.json({ ok: true, provider: r.provider });
  } catch (e) {
    if (e instanceof LLMUnavailableError) return err(e.message, "AI", 503, e.details);
    return err(e instanceof Error ? e.message : String(e), "AI", 503);
  }
}
