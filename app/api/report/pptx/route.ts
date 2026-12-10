import PptxGenJS from "pptxgenjs";
import { NextResponse } from "next/server";
import { parseConfig } from "@/lib/report/config";
import { buildReport } from "@/lib/report/data";
import { buildPptx } from "@/lib/report/pptx";
import { getOriginFilter } from "@/lib/state";

export const maxDuration = 60;

/** The deck for the given builder params as a .pptx download (pptxgenjs runs in Node; it doesn't bundle for the browser). */
export async function GET(req: Request) {
  const config = parseConfig(Object.fromEntries(new URL(req.url).searchParams), await getOriginFilter());
  try {
    const buf = (await buildPptx(PptxGenJS, await buildReport(config)).write({ outputType: "nodebuffer" })) as Buffer;
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "Content-Disposition": `attachment; filename="sbl-report-${config.from}-to-${config.to}.pptx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e), service: "PowerPoint export" }, { status: 500 });
  }
}
