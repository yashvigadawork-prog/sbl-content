import { timingSafeEqual } from "node:crypto";
import { sql } from "./db";
import { postStats } from "./buffer";
import { syncHubSpotStages } from "./leads";
import { getState, setState } from "./state";

/** x-sync-secret must equal SYNC_SECRET (Apps Script and /api/sync, /api/ingest/email). */
export function hasSyncSecret(req: Request) {
  const want = process.env.SYNC_SECRET, got = req.headers.get("x-sync-secret");
  if (!want || !got) return false;
  const a = Buffer.from(want), b = Buffer.from(got);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** HubSpot deal stages + Buffer post stats. Errors are collected per service and stored with the sync time. */
export async function runSync() {
  const out: { hubspot: { synced: number; errors: string[] }; buffer: { posts: number; withMetrics: number; errors: string[] } } = {
    hubspot: { synced: 0, errors: [] }, buffer: { posts: 0, withMetrics: 0, errors: [] },
  };
  try { out.hubspot = await syncHubSpotStages(); } catch (e) { out.hubspot.errors.push(String(e instanceof Error ? e.message : e)); }
  const posts = await sql`select id, buffer_post_id, status from assets where buffer_post_id is not null`;
  for (const p of posts) {
    try {
      const s = await postStats(p.buffer_post_id as string);
      out.buffer.posts++;
      if (s.metrics.length) out.buffer.withMetrics++;
      // Buffer "sent" means the post is live on the platform.
      const status = s.status === "sent" && p.status === "scheduled" ? "published" : p.status;
      await sql`update assets set status = ${status}, meta = coalesce(meta, '{}'::jsonb) || jsonb_build_object('buffer_metrics', ${JSON.stringify(s)}::jsonb) where id = ${p.id}`;
    } catch (e) {
      out.buffer.errors.push(`post ${p.buffer_post_id}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  await setState("last_sync", out);
  return out;
}

/** For the 60-second page refresh: sync only if nobody synced in the last 55 seconds. */
export async function syncIfStale() {
  const last = await getState("last_sync");
  if (last && Date.now() - new Date(last.updated_at).getTime() < 55_000) return null;
  return runSync();
}
