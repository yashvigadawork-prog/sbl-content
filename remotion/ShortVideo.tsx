/** ShortVideo composition (INTEGRATIONS §8): 1080×1920, 30fps, one Sequence per storyboard scene.
 *  Self-contained (relative imports only) because the Remotion CLI bundles it without Next's "@/" aliases. */
import { AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont } from "@remotion/google-fonts/SchibstedGrotesk";

const { fontFamily } = loadFont("normal", { weights: ["500", "700"], subsets: ["latin"] });

export const FPS = 30;
export const WIDTH = 1080;
export const HEIGHT = 1920;

export type Scene = { scene: number; seconds: number; on_screen_text: string; visual: string; voiceover: string };
export type ShortVideoProps = {
  storyboard: Scene[];
  /** Brand colours: the same dark cover palette and short-video hue as /api/og/cover. */
  colors?: { bg: string; ink: string; ink2: string; accent: string };
  brand?: string;
};

export const DEFAULT_COLORS = { bg: "#0f1217", ink: "#eceef2", ink2: "#b4bac4", accent: "#f2718e" };

const sceneFrames = (s: Scene) => Math.max(1, Math.round(Number(s.seconds) * FPS));
export const durationInFrames = (sb: Scene[]) => Math.max(FPS, sb.reduce((n, s) => n + sceneFrames(s), 0));

/** "Rule 1: Start with…" → eyebrow "Rule 1"; other colons stay in the headline. */
function splitEyebrow(t: string): [string | null, string] {
  const m = t.match(/^((?:rule|step|tip|mistake|fix|myth|day|part)\s*\d+)\s*[:\-–—]\s*(.+)$/i);
  return m ? [m[1], m[2]] : [null, t];
}

/** Voiceover split into short caption chunks, each timed by its share of the scene's words. */
function captionChunks(text: string, frames: number) {
  const words = text.split(/\s+/).filter(Boolean);
  const chunks: string[][] = [];
  for (const w of words) {
    const last = chunks.at(-1);
    if (!last || last.length >= 5 || /[.!?,;:]$/.test(last[last.length - 1])) chunks.push([w]);
    else last.push(w);
  }
  let start = 0;
  return chunks.map((c) => {
    const len = Math.max(1, Math.round((c.length / Math.max(1, words.length)) * frames));
    const out = { text: c.join(" "), start, end: start + len };
    start += len;
    return out;
  });
}

function SceneView({ s, frames, colors }: { s: Scene; frames: number; colors: typeof DEFAULT_COLORS }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const [eyebrow, headline] = splitEyebrow(s.on_screen_text.trim());
  const words = headline.split(/\s+/);
  const exit = interpolate(frame, [frames - 8, frames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const size = headline.length > 70 ? 78 : headline.length > 40 ? 92 : 112;
  const caption = captionChunks(s.voiceover, frames).find((c) => frame >= c.start && frame < c.end);

  return (
    <AbsoluteFill style={{ opacity: exit }}>
      <AbsoluteFill style={{ justifyContent: "center", padding: "0 96px", transform: `translateY(${interpolate(exit, [0, 1], [-30, 0])}px)` }}>
        {eyebrow && (
          <div style={{ color: colors.accent, fontSize: 44, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase", marginBottom: 28,
            opacity: spring({ frame, fps, config: { damping: 200 } }) }}>{eyebrow}</div>
        )}
        <div style={{ color: colors.ink, fontSize: size, fontWeight: 700, lineHeight: 1.06, letterSpacing: -2 }}>
          {words.map((w, i) => {
            const p = spring({ frame: frame - 4 - i * 3, fps, config: { damping: 18, stiffness: 140 } });
            const isNum = /\d/.test(w);
            return (
              <span key={i} style={{ display: "inline-block", marginRight: "0.24em", opacity: p, transform: `translateY(${(1 - p) * 40}px)`, color: isNum ? colors.accent : undefined }}>{w}</span>
            );
          })}
        </div>
      </AbsoluteFill>
      {caption && (
        <div style={{ position: "absolute", left: 96, right: 96, bottom: 430, display: "flex", justifyContent: "center" }}>
          <span style={{ background: "rgba(0,0,0,0.55)", color: "#fff", fontSize: 50, fontWeight: 500, lineHeight: 1.25, padding: "16px 28px", borderRadius: 18, textAlign: "center" }}>
            {caption.text}
          </span>
        </div>
      )}
    </AbsoluteFill>
  );
}

export function ShortVideo({ storyboard, colors = DEFAULT_COLORS, brand = "SBL.so" }: ShortVideoProps) {
  const frame = useCurrentFrame();
  const { durationInFrames: total } = useVideoConfig();
  const starts = storyboard.reduce<number[]>((a, s, i) => [...a, i === 0 ? 0 : a[i - 1] + sceneFrames(storyboard[i - 1])], []);
  const glow = interpolate(frame, [0, total], [0, 1]);

  return (
    <AbsoluteFill style={{ backgroundColor: colors.bg, fontFamily }}>
      <AbsoluteFill style={{ background: `radial-gradient(900px 900px at ${30 + glow * 40}% ${20 + glow * 15}%, ${colors.accent}33, transparent 70%)` }} />
      {/* Story-style progress: one segment per scene. */}
      <div style={{ position: "absolute", top: 120, left: 96, right: 96, display: "flex", gap: 12 }}>
        {storyboard.map((s, i) => {
          const p = interpolate(frame, [starts[i], starts[i] + sceneFrames(s)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          return (
            <div key={i} style={{ flex: 1, height: 8, borderRadius: 4, background: `${colors.ink}33`, overflow: "hidden" }}>
              <div style={{ width: `${p * 100}%`, height: "100%", background: colors.ink }} />
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", top: 168, left: 96, color: colors.ink2, fontSize: 40, fontWeight: 700, letterSpacing: 1 }}>{brand}</div>
      {storyboard.map((s, i) => (
        <Sequence key={i} from={starts[i]} durationInFrames={sceneFrames(s)} name={`Scene ${s.scene}`}>
          <SceneView s={s} frames={sceneFrames(s)} colors={colors} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
}
