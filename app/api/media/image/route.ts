import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "@/lib/db";
import { pollinationsSources, fetchPollinations, isWatermarked } from "@/lib/pollinations";
import type { Asset, MediaItem } from "@/types";

export const maxDuration = 60;

/** Generates one illustrative image for an asset (one at a time: anonymous Pollinations allows ~1 request / 15s). */
export async function POST(req: Request) {
  const p = z.object({ assetId: z.string().uuid() }).safeParse(await req.json().catch(() => ({})));
  if (!p.success) return NextResponse.json({ error: "assetId is required", service: "App" }, { status: 400 });
  const a = (await sql`select * from assets where id = ${p.data.assetId}`)[0] as unknown as Asset | undefined;
  if (!a) return NextResponse.json({ error: "Asset not found", service: "App" }, { status: 404 });
  const prompt = (a.meta.image_prompt as string | undefined) ?? a.hook ?? a.title ?? "B2B outreach";
  const seed = Math.floor(Math.random() * 1_000_000);
  let src = "";
  const errors: string[] = [];
  for (const candidate of pollinationsSources(prompt, seed)) {
    try {
      const res = await fetchPollinations(candidate, AbortSignal.timeout(50_000));
      if (res.ok && res.headers.get("content-type")?.startsWith("image/")) { src = candidate; break; }
      const body = (await res.json().catch(() => null)) as { error?: { message?: string } | string } | null;
      const msg = typeof body?.error === "string" ? body.error : body?.error?.message;
      const why = msg ?? (res.status === 401 ? "key rejected" : `HTTP ${res.status}`);
      errors.push(`${new URL(candidate).host}: ${why}`);
    } catch (e) {
      errors.push(`${new URL(candidate).host}: ${e instanceof Error ? e.message : e}`);
    }
  }
  if (!src) return NextResponse.json({ error: `Pollinations didn't return an image (${errors.join("; ")})`, service: "Pollinations" }, { status: 502 });

  // Public, extension-terminated proxy URL so Buffer can fetch it (INTEGRATIONS §1 Images).
  const item: MediaItem = { type: "image", url: `/api/media/p/${a.id}-${seed}.jpg`, alt: (a.alt_text ?? prompt).slice(0, 125) };
  const media = [item, ...(a.media ?? []).filter((m) => !m.url.includes("/api/media/p/"))];
  const meta = { ...a.meta, pollinations: { ...(a.meta.pollinations as Record<string, string> | undefined), [String(seed)]: src } };
  await sql`update assets set media = ${JSON.stringify(media)}, meta = ${JSON.stringify(meta)} where id = ${a.id}`;
  return NextResponse.json({ ok: true, media: item, watermark: isWatermarked(src), fallbackReason: errors[0] });
}
