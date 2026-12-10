// Renders a short-video asset's storyboard to an MP4 on this laptop (Remotion; not on Vercel).
// Usage: npm run video                 → the newest short-video asset that has a storyboard
//        npm run video -- <asset id>   → that asset
import { neon } from "@neondatabase/serverless";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";

const id = process.argv[2];
const sql = neon(process.env.DATABASE_URL);
const [a] = id
  ? await sql`select a.id, a.status, a.meta, c.title from assets a join campaigns c on c.id = a.campaign_id where a.id = ${id} and a.channel = 'short_video'`
  : await sql`select a.id, a.status, a.meta, c.title from assets a join campaigns c on c.id = a.campaign_id where a.channel = 'short_video' and jsonb_array_length(coalesce(a.meta->'storyboard', '[]')) > 0 order by a.created_at desc limit 1`;
if (!a?.meta?.storyboard?.length) { console.error(id ? `No short-video asset ${id} with a storyboard.` : "No short-video asset with a storyboard yet. Write the assets first."); process.exit(1); }

mkdirSync("out", { recursive: true });
writeFileSync("out/props.json", JSON.stringify({ storyboard: a.meta.storyboard }, null, 2));
const file = `out/short-${a.id.slice(0, 8)}.mp4`;
console.log(`Rendering "${a.title}" (asset ${a.id}, status ${a.status}, ${a.meta.storyboard.length} scenes) → ${file}`);
execFileSync("npx", ["remotion", "render", "remotion/index.ts", "ShortVideo", file, "--props=./out/props.json"], { stdio: "inherit" });
if (!existsSync(file)) { console.error("Remotion finished but the MP4 is missing."); process.exit(1); }
console.log(`Done: ${file} (${(statSync(file).size / 1e6).toFixed(1)} MB). Captions are on screen; there is no voiceover audio.`);
