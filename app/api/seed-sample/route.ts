import { NextResponse } from "next/server";
import { clearSample, seedSample } from "@/lib/sample/seed";

export const maxDuration = 60;

/** POST loads sample data (clearing old sample rows first); DELETE removes only origin='sample' rows and the sample campaign. */
export async function POST() {
  try {
    return NextResponse.json({ ok: true, ...(await seedSample()) });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e), service: "Database" }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    await clearSample();
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e), service: "Database" }, { status: 500 });
  }
}
