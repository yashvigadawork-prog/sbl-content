import { NextResponse } from "next/server";
import { hasSyncSecret, runSync } from "@/lib/sync";

export const maxDuration = 60;

/** Apps Script timer (every 15 min): HubSpot stages + Buffer stats. Needs x-sync-secret. */
export async function POST(req: Request) {
  if (!hasSyncSecret(req)) return NextResponse.json({ error: "Missing or wrong x-sync-secret", service: "Sync" }, { status: 401 });
  const r = await runSync();
  return NextResponse.json({ ok: !r.hubspot.errors.length && !r.buffer.errors.length, ...r });
}
