import { NextResponse } from "next/server";
import { z } from "zod";
import { sql } from "@/lib/db";
import { BUFFER_SERVICE, BufferError, deletePost, reschedulePost, schedulePost } from "@/lib/buffer";
import type { Asset } from "@/types";

export const maxDuration = 60;

const Body = z.object({
  assetId: z.string().uuid(),
  action: z.enum(["schedule", "move", "unschedule"]),
  dueAt: z.string().datetime({ offset: true }).optional(),
});

const err = (error: string, status = 400, service = "App") => NextResponse.json({ error, service }, { status });

/**
 * schedule: send an approved social asset to Buffer (status → scheduled only on PostActionSuccess).
 * move: calendar drag. Updates Buffer first when the post is already there, so the two never disagree.
 * unschedule: deletes the Buffer post and returns the asset to approved.
 */
export async function POST(req: Request) {
  const p = Body.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return err("assetId and a valid action are required");
  const { assetId, action, dueAt } = p.data;
  const [a] = (await sql`select * from assets where id = ${assetId}`) as unknown as Asset[];
  if (!a) return err("Asset not found", 404);

  try {
    if (action === "move") {
      if (!dueAt) return err("dueAt is required to move an asset");
      if (["sent", "published"].includes(a.status)) return err("Sent or published assets can't be moved", 409);
      if (a.buffer_post_id) await reschedulePost(a.buffer_post_id, new Date(dueAt).toISOString());
      await sql`update assets set scheduled_for = ${dueAt} where id = ${assetId}`;
      return NextResponse.json({ ok: true, scheduled_for: dueAt, buffer: !!a.buffer_post_id });
    }

    if (action === "unschedule") {
      if (a.status !== "scheduled" || !a.buffer_post_id) return err("This asset isn't scheduled in Buffer", 409);
      await deletePost(a.buffer_post_id);
      await sql`update assets set status = 'approved', buffer_post_id = null, meta = coalesce(meta, '{}'::jsonb) - 'buffer_metrics' where id = ${assetId}`;
      return NextResponse.json({ ok: true, status: "approved" });
    }

    // schedule
    if (!BUFFER_SERVICE[a.channel]) return err(`${a.channel} isn't posted through Buffer`);
    if (a.status !== "approved") return err(a.status === "scheduled" ? "Already scheduled in Buffer" : "Approve the asset before scheduling it", 409);
    const when = dueAt ?? a.scheduled_for;
    if (!when) return err("Pick a time on the calendar first");
    if (new Date(when).getTime() < Date.now() + 2 * 60_000) return err("Pick a time at least 2 minutes from now");
    const r = await schedulePost(a, new Date(when).toISOString());
    const meta = { ...a.meta, buffer: { channel: r.channelName, firstCommentInBody: r.firstCommentInBody } };
    await sql`update assets set status = 'scheduled', buffer_post_id = ${r.postId}, scheduled_for = ${r.dueAt}, meta = ${JSON.stringify(meta)} where id = ${assetId}`;
    return NextResponse.json({ ok: true, status: "scheduled", buffer_post_id: r.postId, scheduled_for: r.dueAt, channel: r.channelName, firstCommentInBody: r.firstCommentInBody });
  } catch (e) {
    if (e instanceof BufferError) return err(e.message, 502, "Buffer");
    return err(e instanceof Error ? e.message : String(e), 500);
  }
}
