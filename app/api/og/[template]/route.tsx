import { ImageResponse } from "next/og";

/** Branded text graphics (INTEGRATIONS §6). URL ends in .png so Buffer accepts it: /api/og/quote.png?headline=…&sub=…&channel=…&theme=light|dark */
const SIZES: Record<string, [number, number]> = { quote: [1200, 1200], carousel: [1080, 1350], ad: [1200, 628], cover: [1080, 1920] };

/** Same hues as the app's channel tokens (light / dark). */
const CH: Record<string, [string, string]> = {
  email: ["#4f46e5", "#8b8cf8"], linkedin: ["#0a66c2", "#5aa2e8"], x: ["#16171b", "#d9dce2"], seo_blog_aeo: ["#0f8a7e", "#3fbfae"],
  short_video: ["#e11d48", "#f2718e"], paid_ads: ["#d97706", "#f0b04a"],
};

let fontCache: Promise<ArrayBuffer | null> | null = null;
/** Schibsted Grotesk (the app's face), fetched once as TTF; falls back to the default font if unavailable. */
function loadFont(): Promise<ArrayBuffer | null> {
  fontCache ??= (async () => {
    try {
      const css = await (await fetch("https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@700", { headers: { "User-Agent": "Mozilla/4.0" } })).text();
      const url = css.match(/src: url\((.+?)\) format\('(?:truetype|opentype)'\)/)?.[1];
      return url ? await (await fetch(url)).arrayBuffer() : null;
    } catch { return null; }
  })();
  return fontCache;
}

export async function GET(req: Request, { params }: { params: Promise<{ template: string }> }) {
  const { template: raw } = await params;
  const template = raw.replace(/\.png$/, "");
  const size = SIZES[template];
  if (!size) return new Response("Unknown template", { status: 404 });
  const q = new URL(req.url).searchParams;
  const headline = (q.get("headline") ?? "SBL.so").slice(0, 160);
  const sub = (q.get("sub") ?? "").slice(0, 180);
  const channel = q.get("channel") ?? "linkedin";
  const slide = q.get("slide");
  const dark = q.get("theme") === "dark" || template === "cover";
  const [w, h] = size;
  const accent = (CH[channel] ?? CH.linkedin)[dark ? 1 : 0];
  const bg = dark ? "#0f1217" : "#f5f4f1";
  const ink = dark ? "#eceef2" : "#16171b";
  const ink2 = dark ? "#b4bac4" : "#45464d";
  const font = await loadFont();
  const pad = Math.round(w * 0.08);
  const headSize = template === "ad" ? 64 : template === "cover" ? 104 : headline.length > 90 ? 68 : 84;

  return new ImageResponse(
    (
      <div style={{ width: w, height: h, display: "flex", flexDirection: "column", background: bg, padding: pad, fontFamily: font ? "Schibsted" : undefined }}>
        <div style={{ display: "flex", height: 14, width: Math.round(w * 0.18), background: accent, borderRadius: 7 }} />
        <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: template === "cover" ? "center" : "flex-end", gap: 28 }}>
          <div style={{ display: "flex", fontSize: headSize, lineHeight: 1.08, letterSpacing: "-0.02em", color: ink, fontWeight: 700 }}>{headline}</div>
          {sub && <div style={{ display: "flex", fontSize: Math.round(headSize * 0.42), lineHeight: 1.35, color: ink2 }}>{sub}</div>}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: Math.round(pad * 0.6), color: ink2, fontSize: 30 }}>
          <div style={{ display: "flex", color: ink, fontWeight: 700 }}>SBL.so</div>
          {slide ? <div style={{ display: "flex" }}>{slide}</div> : <div style={{ display: "flex" }}>Shubham Kumar, CEO</div>}
        </div>
      </div>
    ),
    {
      width: w, height: h,
      fonts: font ? [{ name: "Schibsted", data: font, weight: 700, style: "normal" }] : undefined,
      headers: { "Cache-Control": "public, max-age=86400, immutable" },
    },
  );
}
