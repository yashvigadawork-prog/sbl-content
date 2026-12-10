import { sql } from "@/lib/db";
import { fetchPollinations } from "@/lib/pollinations";

/** /api/media/p/<assetId>-<seed>.jpg → streams the stored Pollinations image (same seed = same image). */
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const m = file.match(/^([0-9a-f-]{36})-(\d+)\.jpg$/i);
  if (!m) return new Response("Not found", { status: 404 });
  const rows = await sql`select meta from assets where id = ${m[1]}`;
  const src = (rows[0]?.meta as { pollinations?: Record<string, string> } | undefined)?.pollinations?.[m[2]];
  if (!src) return new Response("Not found", { status: 404 });
  const res = await fetchPollinations(src);
  if (!res.ok) return new Response(`Upstream image failed (HTTP ${res.status})`, { status: 502 });
  return new Response(res.body, { headers: { "Content-Type": res.headers.get("content-type") ?? "image/jpeg", "Cache-Control": "public, max-age=86400, immutable" } });
}
