/**
 * SAMPLE_DATA_SPEC.md, implemented literally. Deterministic (mulberry32, seed 42) for a given "yesterday".
 * Every row is origin='sample'; sample leads never touch HubSpot.
 */
import { sql } from "../db";
import { getState, setState } from "../state";
import type { AnalyticsChannel, AssetChannel } from "@/types";
import { ASSET_TO_ANALYTICS } from "@/types";

export const SAMPLE_TITLE = "Sample: Safest LinkedIn outreach tool (demo data)";
const SAMPLE_URL = "https://sbl.so/questions/safest-linkedin-outreach-tool-avoid-ban/";
export const REVENUE_PER_CUSTOMER = 1188; // assumption: $99/month × 12 (company.md entry price)

function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeRng() {
  const r = mulberry32(42);
  const normal = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  // Exact Bernoulli sum for small n, normal approximation above that: whole numbers, never above n.
  const binom = (n: number, p: number) => {
    if (n <= 0 || p <= 0) return 0;
    if (n < 60) { let k = 0; for (let i = 0; i < n; i++) if (r() < p) k++; return k; }
    return Math.max(0, Math.min(n, Math.round(n * p + Math.sqrt(n * p * (1 - p)) * normal())));
  };
  const pick = <T,>(items: T[], weights: number[]) => {
    const total = weights.reduce((a, b) => a + b, 0);
    let x = r() * total;
    for (let i = 0; i < items.length; i++) { x -= weights[i]; if (x < 0) return items[i]; }
    return items[items.length - 1];
  };
  return { r, normal, binom, pick, int: (n: number) => Math.floor(r() * n) };
}

type Model = { perPost: number; visit: number; lead: number; sql: number; cust: number; trend: [number, number] };
const MODEL: Record<AnalyticsChannel, Model> = {
  email: { perPost: 1800, visit: 0.04, lead: 0.024, sql: 0.3, cust: 0.25, trend: [1, 1.15] },
  linkedin: { perPost: 2500, visit: 0.009, lead: 0.015, sql: 0.18, cust: 0.15, trend: [1, 1] },
  x: { perPost: 150, visit: 0.01, lead: 0.01, sql: 0.1, cust: 0.1, trend: [1, 0.9] },
  seo_blog_aeo: { perPost: 900, visit: 0.03, lead: 0.026, sql: 0.2, cust: 0.2, trend: [0.8, 1.4] },
  short_video: { perPost: 1200, visit: 0.006, lead: 0.01, sql: 0.12, cust: 0.12, trend: [0.7, 1.2] },
  paid_ads: { perPost: 3000, visit: 0.006, lead: 0.009, sql: 0.15, cust: 0.12, trend: [1, 1] },
};
const CHANNELS = Object.keys(MODEL) as AnalyticsChannel[];

export const COSTS: { channel: AnalyticsChannel; ads_usd: number; tools_usd: number; team_hours: number; source_note: string }[] = [
  { channel: "email", ads_usd: 0, tools_usd: 49, team_hours: 12, source_note: "Tools: Brevo-class sending plan (estimate). Benchmark: email avg B2B CPL about $53 (Martal 2026)." },
  { channel: "linkedin", ads_usd: 0, tools_usd: 0, team_hours: 16, source_note: "Organic founder posting. Benchmark: paid LinkedIn leads can run $300+ (DemandGen Insider 2026), so organic is the low-cost route." },
  { channel: "x", ads_usd: 0, tools_usd: 0, team_hours: 4, source_note: "Cross-posting from LinkedIn (company.md §4.3)." },
  { channel: "seo_blog_aeo", ads_usd: 0, tools_usd: 99, team_hours: 40, source_note: "Tools: SEO suite estimate. Benchmark: SEO avg B2B CPL about $31 (Martal 2026)." },
  { channel: "short_video", ads_usd: 0, tools_usd: 20, team_hours: 12, source_note: "Tools: editing app estimate." },
  { channel: "paid_ads", ads_usd: 1500, tools_usd: 0, team_hours: 8, source_note: "Ad spend is a sample budget. Benchmark: B2B cross-channel median CPL about $198 (DemandGen Insider 2026)." },
];

const FIRST = ["Aarav", "Maya", "Diego", "Amara", "Kenji", "Leila", "Tomasz", "Priya", "Jonah", "Fatima", "Mateo", "Ingrid", "Kwame", "Sofia", "Ravi", "Hana", "Lucas", "Zainab", "Oliver", "Mei", "Arjun", "Elena", "Samuel", "Nadia", "Theo", "Ananya", "Felix", "Yara", "Marcus", "Ines",
  "Kabir", "Chloe", "Emeka", "Lena", "Rohan", "Aisha", "Henrik", "Sara", "Tariq", "Julia", "Vikram", "Noor", "Andre", "Freya", "Ishaan", "Camila", "Daniel", "Amina", "Nikhil", "Greta", "Omar", "Rhea", "Pablo", "Saanvi", "Ethan", "Lucia", "Dev", "Astrid", "Karan", "Wanjiru"];
const LAST = ["Mehta", "Okafor", "Silva", "Tanaka", "Haddad", "Kowalski", "Iyer", "Bennett", "Rahman", "García", "Lindqvist", "Mensah", "Rossi", "Nair", "Sato", "Moreau", "Hussain", "Clarke", "Chen", "Kapoor", "Petrova", "Adeyemi", "Volkov", "Dubois", "Sharma", "Becker", "Ito", "Brooks", "Costa", "Reddy",
  "Singh", "Laurent", "Eze", "Fischer", "Banerjee", "Yusuf", "Berg", "Cohen", "Aziz", "Novak", "Rao", "Kaur", "Mendes", "Olsen", "Joshi", "Ortega", "Park", "Bello", "Desai", "Schmidt", "Farouk", "Pillai", "Navarro", "Gupta", "Walsh", "Romero", "Malhotra", "Holm", "Arora", "Kamau"];
const COMPANIES = ["Northwind Outbound", "Pixel & Pipe Agency", "Brightlane Growth", "Cobalt Reach", "Fieldnote Sales", "Harbor Lead Co", "Kite & Key Consulting", "Lumen B2B", "Meridian Pipeline", "Oakline Partners",
  "Quarry Labs", "Redwood Outreach", "Saffron Digital", "Tidewater SaaS", "Upland Coaching", "Vantage Demand", "Wildcard Studio", "Zephyr Leadgen", "Copperfield Sales", "Ember Agency"];
const MESSAGES: Record<"form" | "email_reply" | "comment" | "dm", string[]> = {
  form: ["Want to automate LinkedIn follow-ups for my agency's clients", "We run 8 client accounts and keep hitting limits. Can we talk?", "Looking for a safer alternative to our current outreach tool", "Founder here, doing all sales myself. Need help with LinkedIn sequences", "Interested in a demo for our SDR team"],
  email_reply: ["Interesting — what's the pricing for 5 seats?", "Can this run on multiple client profiles?", "Does it pause automatically when LinkedIn warns?", "Send me the safety checklist please", "Can we get a call next week?"],
  comment: ["LEAD — would love the checklist", "Commenting for the guide", "This is exactly our problem with client accounts", "How does it handle connection limits?", "Following, keen to try this"],
  dm: ["Hey, saw your post on account safety. Does SBL.so work with Sales Navigator?", "Saw your thread, can I get trial access?", "Do you support agencies with 10+ seats?", "Quick question on pricing for founders", "Would this work for WhatsApp follow-ups too?"],
};

const SAMPLE_ASSETS: AssetChannel[] = ["email_newsletter", "email_nurture_1", "email_nurture_2", "email_nurture_3", "email_sdr", "linkedin", "x_thread", "seo_blog_aeo", "short_video", "paid_ads"];

/** Yesterday in IST as YYYY-MM-DD. */
function yesterdayIST() {
  return new Date(Date.now() + 330 * 60_000 - 86_400_000).toISOString().slice(0, 10);
}
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const slug = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export async function clearSample() {
  const st = await getState<{ campaignId: string }>("sample_campaign");
  await sql`delete from clicks where origin = 'sample'`;
  await sql`delete from leads where origin = 'sample'`;
  await sql`delete from channel_history where origin = 'sample'`;
  await sql`delete from campaigns where id = ${st?.value.campaignId ?? null} or title = ${SAMPLE_TITLE}`;
  await sql`delete from app_state where key = 'sample_campaign'`;
}

export async function seedSample() {
  await clearSample(); // loading twice gives the same data, never doubles it
  const g = makeRng();
  const end = yesterdayIST();

  // §2 channel_history
  const hist: { day: string; channel: AnalyticsChannel; posts: number; impressions: number; clicks: number; leads: number; sqls: number; customers: number }[] = [];
  let skipDay = -1;
  for (let i = 0; i < 90; i++) {
    const day = addDays(end, i - 89);
    const dow = new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 Sun … 6 Sat
    if (dow === 1 || i === 0) skipDay = g.r() < 0.5 ? 1 + g.int(5) : -1; // new week: maybe skip one weekday (4–5 posts/week)
    const t = i / 89;
    const liDay = dow >= 1 && dow <= 5 && dow !== skipDay;
    for (const ch of CHANNELS) {
      const m = MODEL[ch];
      const posts = ch === "email" ? +(dow === 2 || dow === 4) : ch === "linkedin" || ch === "x" ? +liDay : ch === "seo_blog_aeo" ? 1 : ch === "short_video" ? +(dow === 3 || dow === 6) : 0;
      const running = ch === "paid_ads" ? 1 : posts;
      const trend = m.trend[0] + (m.trend[1] - m.trend[0]) * t;
      const impressions = running ? Math.round(running * m.perPost * trend * Math.exp(0.25 * g.normal())) : 0;
      const clicks = g.binom(impressions, m.visit);
      const leads = g.binom(clicks, m.lead);
      const sqls = g.binom(leads, m.sql);
      const customers = g.binom(sqls, m.cust);
      hist.push({ day, channel: ch, posts, impressions, clicks, leads, sqls, customers });
    }
  }
  await sql`insert into channel_history (day, channel, posts, impressions, clicks, leads, sqls, customers, revenue_usd, origin)
    select d, c, p, i, k, l, s, cu, cu * ${REVENUE_PER_CUSTOMER}, 'sample'
    from unnest(${hist.map((h) => h.day)}::date[], ${hist.map((h) => h.channel)}::text[], ${hist.map((h) => h.posts)}::int[], ${hist.map((h) => h.impressions)}::int[],
      ${hist.map((h) => h.clicks)}::int[], ${hist.map((h) => h.leads)}::int[], ${hist.map((h) => h.sqls)}::int[], ${hist.map((h) => h.customers)}::int[]) as t(d, c, p, i, k, l, s, cu)`;

  // §3 channel_costs (benchmark estimates, not origin-tagged: they stay on Clear)
  for (const c of COSTS) {
    await sql`insert into channel_costs (channel, ads_usd, tools_usd, team_hours, hourly_rate_usd, source_note)
      values (${c.channel}, ${c.ads_usd}, ${c.tools_usd}, ${c.team_hours}, 25, ${c.source_note})
      on conflict (channel) do update set ads_usd = excluded.ads_usd, tools_usd = excluded.tools_usd, team_hours = excluded.team_hours,
        hourly_rate_usd = excluded.hourly_rate_usd, source_note = excluded.source_note`;
  }

  // §1 sample campaign, one published asset per channel, 2 links each
  const [camp] = await sql`insert into campaigns (title, source_url, persona, objective, effort_tier, source_kind)
    values (${SAMPLE_TITLE}, ${SAMPLE_URL}, 'A', 'trial sign-ups', 'standard', 'original') returning id`;
  const campaignId = camp.id as string;
  await setState("sample_campaign", { campaignId });
  const assets: { id: string; channel: AssetChannel; main: string; inline: string }[] = [];
  for (const [n, ch] of SAMPLE_ASSETS.entries()) {
    const [a] = await sql`insert into assets (campaign_id, channel, title, body, status, scheduled_for, sent_at)
      values (${campaignId}, ${ch}, 'Sample asset', 'Sample asset: placeholder text so the dashboards have something to show.', 'published', now() - interval '14 days', now() - interval '14 days') returning id`;
    const an = ASSET_TO_ANALYTICS[ch];
    const codes = { main: `smp${n}m`, inline: `smp${n}i` };
    for (const [pos, code] of [["main_cta", codes.main], ["inline_1", codes.inline]] as const) {
      const utm = { utm_source: an, utm_medium: an === "email" ? "email" : "social", utm_campaign: campaignId, utm_content: `${pos}-${code}` };
      await sql`insert into links (code, asset_id, campaign_id, channel, position, destination_url, utm) values (${code}, ${a.id}, ${campaignId}, ${an}, ${pos}, ${SAMPLE_URL}, ${JSON.stringify(utm)})`;
    }
    assets.push({ id: a.id as string, channel: ch, ...codes });
  }
  const assetsFor = (an: AnalyticsChannel) => assets.filter((a) => ASSET_TO_ANALYTICS[a.channel] === an);
  const totals = (k: "clicks" | "leads") => CHANNELS.map((ch) => hist.filter((h) => h.channel === ch).reduce((s, h) => s + h[k], 0));

  // §5 400 clicks over the last 14 days, peaks 10–12 and 19–21 IST
  const clickW = totals("clicks");
  const clicks: { code: string; channel: string; at: string }[] = [];
  for (let i = 0; i < 400; i++) {
    const ch = g.pick(CHANNELS, clickW);
    const list = assetsFor(ch);
    const a = list[g.int(list.length)];
    const code = g.r() < 0.7 ? a.main : a.inline;
    const band = g.r();
    const hour = band < 0.35 ? 10 + g.r() * 2 : band < 0.7 ? 19 + g.r() * 2 : 7 + g.r() * 16;
    const day = addDays(end, -g.int(14));
    const at = new Date(Date.parse(`${day}T00:00:00+05:30`) + hour * 3_600_000).toISOString();
    clicks.push({ code, channel: ch, at });
  }
  await sql`insert into clicks (code, channel, user_agent, referrer, origin, created_at)
    select c, ch, 'Sample data', null, 'sample', at from unnest(${clicks.map((c) => c.code)}::text[], ${clicks.map((c) => c.channel)}::text[], ${clicks.map((c) => c.at)}::timestamptz[]) as t(c, ch, at)`;

  // §4 60 leads over the last 30 days
  const leadW = totals("leads");
  const social: AnalyticsChannel[] = ["linkedin", "x"];
  const socialW = social.map((s) => leadW[CHANNELS.indexOf(s)]);
  const leads: { asset: string; code: string | null; channel: string; source: string; name: string; email: string; company: string; message: string; persona: string; icp: number; stage: string; at: string }[] = [];
  for (let i = 0; i < 60; i++) {
    const source = g.pick(["form", "email_reply", "comment", "dm"] as const, [40, 25, 25, 10]);
    const ch: AnalyticsChannel = source === "form" ? g.pick(CHANNELS, leadW) : source === "email_reply" ? "email" : g.pick(social, socialW);
    const persona = g.pick(["A", "B", "C", "D", "E"], [35, 25, 20, 10, 10]);
    const icp = Math.max(0, Math.min(100, Math.round(["A", "B", "C"].includes(persona) ? 72 + 12 * g.normal() : 55 + 15 * g.normal())));
    const boost = (persona === "A" || persona === "B") && icp >= 75 ? 2 : 1;
    const stage = g.pick(["new", "contacted", "sql", "customer", "lost"], [45, 25, 18 * boost, 6 * boost, 6]);
    const first = FIRST[i], last = LAST[(i * 7) % LAST.length], company = COMPANIES[g.int(COMPANIES.length)];
    const list = assetsFor(ch);
    const a = list[g.int(list.length)];
    const day = addDays(end, -g.int(30));
    leads.push({
      asset: a.id, code: source === "form" ? a.main : null, channel: ch, source, name: `${first} ${last}`,
      email: `${slug(first)}@${slug(company)}.example`, company, message: MESSAGES[source][g.int(5)], persona, icp, stage,
      at: new Date(Date.parse(`${day}T00:00:00+05:30`) + (8 + g.r() * 13) * 3_600_000).toISOString(),
    });
  }
  const col = <K extends keyof (typeof leads)[number]>(k: K) => leads.map((l) => l[k]);
  await sql`insert into leads (campaign_id, asset_id, code, channel, source_type, name, email, company, message, persona, icp_score, stage, origin, created_at)
    select ${campaignId}::uuid, a, c, ch, src, n, e, co, m, p, i, st, 'sample', at
    from unnest(${col("asset")}::uuid[], ${col("code")}::text[], ${col("channel")}::text[], ${col("source")}::text[], ${col("name")}::text[], ${col("email")}::text[],
      ${col("company")}::text[], ${col("message")}::text[], ${col("persona")}::text[], ${col("icp")}::int[], ${col("stage")}::text[], ${col("at")}::timestamptz[])
      as t(a, c, ch, src, n, e, co, m, p, i, st, at)`;
  return { campaignId, history: hist.length, costs: COSTS.length, assets: assets.length, links: assets.length * 2, clicks: clicks.length, leads: leads.length };
}
