import nodemailer from "nodemailer";
import { sql, hasDb } from "./db";
import { getState, setState } from "./state";

export type Health = "connected" | "missing" | "erroring" | "optional";
export interface ServiceStatus {
  key: string; name: string; role: string; health: Health; detail: string; envVars: string[]; checkedAt: string;
}

const TABLES = ["campaigns", "ideas", "channel_scores", "assets", "links", "clicks", "leads", "channel_history", "channel_costs", "reports", "app_state"];
const missing = (vars: string[]) => vars.filter((v) => !process.env[v]);
const now = () => new Date().toISOString();

async function withTimeout<T>(p: Promise<T>, ms = 6000): Promise<T> {
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error(`timed out after ${ms / 1000}s`)), ms))]);
}
const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 200);

function base(key: string, name: string, role: string, envVars: string[], optional = false): ServiceStatus | null {
  const m = missing(envVars);
  if (m.length) return { key, name, role, envVars, checkedAt: now(), health: optional ? "optional" : "missing", detail: `Not set: ${m.join(", ")}` };
  return null;
}

async function checkNeon(): Promise<ServiceStatus> {
  const s = base("neon", "Neon Postgres", "Database", ["DATABASE_URL"]);
  if (s) return s;
  try {
    const rows = await withTimeout(sql`select table_name from information_schema.tables where table_schema = 'public'`);
    const have = new Set(rows.map((r) => r.table_name as string));
    const absent = TABLES.filter((t) => !have.has(t));
    return { key: "neon", name: "Neon Postgres", role: "Database", envVars: ["DATABASE_URL"], checkedAt: now(),
      health: absent.length ? "erroring" : "connected",
      detail: absent.length ? `Connected, but tables missing: ${absent.join(", ")}. Run schema.sql.` : `All ${TABLES.length} tables present` };
  } catch (e) {
    return { key: "neon", name: "Neon Postgres", role: "Database", envVars: ["DATABASE_URL"], checkedAt: now(), health: "erroring", detail: errMsg(e) };
  }
}

async function httpCheck(key: string, name: string, role: string, envVars: string[], fn: () => Promise<string>): Promise<ServiceStatus> {
  const s = base(key, name, role, envVars);
  if (s) return s;
  try {
    return { key, name, role, envVars, checkedAt: now(), health: "connected", detail: await withTimeout(fn()) };
  } catch (e) {
    return { key, name, role, envVars, checkedAt: now(), health: "erroring", detail: errMsg(e) };
  }
}

async function okJson(res: Response, service: string) {
  if (!res.ok) throw new Error(`${service} answered HTTP ${res.status}`);
  return res.json();
}

const checkGemini = () => httpCheck("gemini", "Gemini", "LLM (primary)", ["GEMINI_API_KEY"], async () => {
  const model = process.env.GEMINI_MODEL ?? "gemini-3.5-flash";
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}`, {
    headers: { "x-goog-api-key": process.env.GEMINI_API_KEY! }, cache: "no-store",
  });
  await okJson(res, "Gemini");
  return `Key valid · model ${model} available`;
});

const checkGroq = () => httpCheck("groq", "Groq", "LLM (fallback)", ["GROQ_API_KEY"], async () => {
  const res = await fetch("https://api.groq.com/openai/v1/models", { headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}` }, cache: "no-store" });
  const j = (await okJson(res, "Groq")) as { data?: { id: string }[] };
  const model = process.env.GROQ_MODEL ?? "openai/gpt-oss-120b";
  const has = j.data?.some((m) => m.id === model);
  if (!has) throw new Error(`Key valid, but model ${model} is not listed`);
  return `Key valid · model ${model} available`;
}).then((st) =>
  // Without Groq, llm.ts falls back to Gemini Flash-Lite, so a missing key is optional rather than a gap.
  st.health === "missing" && process.env.GEMINI_API_KEY
    ? { ...st, health: "optional" as const, detail: `Not set. Backup in use instead: Gemini ${process.env.GEMINI_FALLBACK_MODEL ?? "gemini-3.5-flash-lite"}${process.env.GEMINI_API_KEY_2 ? " on GEMINI_API_KEY_2" : ""}` }
    : st);

const checkBuffer = () => httpCheck("buffer", "Buffer", "Social scheduling (LinkedIn, X, Instagram)", ["BUFFER_API_KEY"], async () => {
  const gql = async (query: string) => {
    const res = await fetch("https://api.buffer.com", {
      method: "POST", cache: "no-store",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.BUFFER_API_KEY}` },
      body: JSON.stringify({ query }),
    });
    const j = (await okJson(res, "Buffer")) as { data?: Record<string, unknown>; errors?: { message: string }[] };
    if (j.errors?.length) throw new Error(`Buffer: ${j.errors[0].message}`);
    return j.data!;
  };
  const orgData = (await gql("query GetOrganizations { account { organizations { id name ownerEmail } } }")) as {
    account: { organizations: { id: string; name: string }[] };
  };
  const org = orgData.account.organizations[0];
  if (!org) throw new Error("Buffer key works, but the account has no organization");
  const chData = (await gql(`query GetChannels { channels(input: { organizationId: "${org.id}" }) { id name displayName service avatar isQueuePaused } }`)) as {
    channels: { id: string; name: string; displayName: string | null; service: string; isQueuePaused: boolean }[];
  };
  await setState("buffer_channels", { organizationId: org.id, channels: chData.channels });
  const list = chData.channels.map((c) => `${c.service} (${c.displayName ?? c.name})`).join(", ");
  return chData.channels.length ? `Org “${org.name}” · channels: ${list}` : `Org “${org.name}” · no channels connected yet`;
});

const checkGmail = () => httpCheck("gmail", "Gmail SMTP", "Email sending (own inboxes only)", ["GMAIL_USER", "GMAIL_APP_PASSWORD", "TEST_EMAIL_TO", "STAKEHOLDER_EMAIL_TO"], async () => {
  const t = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD } });
  await t.verify();
  return `SMTP login OK as ${process.env.GMAIL_USER}`;
});

const checkHubspot = () => httpCheck("hubspot", "HubSpot", "CRM (live leads only)", ["HUBSPOT_TOKEN"], async () => {
  const res = await fetch("https://api.hubapi.com/account-info/v3/details", { headers: { Authorization: `Bearer ${process.env.HUBSPOT_TOKEN}` }, cache: "no-store" });
  const j = (await okJson(res, "HubSpot")) as { portalId?: number };
  if (j.portalId) await setState("hubspot_portal", { portalId: j.portalId });
  return `Token valid · portal ${j.portalId}`;
});

async function checkAppsScript(): Promise<ServiceStatus> {
  const envVars = ["SYNC_SECRET"];
  const s = base("apps_script", "Apps Script", "Gmail reply sync, every 15 min", envVars);
  if (s) return s;
  const last = await getState("last_sync");
  return { key: "apps_script", name: "Apps Script", role: "Gmail reply sync, every 15 min", envVars, checkedAt: now(),
    health: last ? "connected" : "missing",
    detail: last ? `Last /api/sync call: ${new Date(last.updated_at).toISOString()}` : "SYNC_SECRET set. No sync received yet: add the script and its 15-minute trigger (scripts/apps-script.gs)." };
}

async function checkCompetitorRss(): Promise<ServiceStatus> {
  const s = { key: "competitor_rss", name: "Competitor RSS", role: "Trend signals from competitor blogs", envVars: [] as string[], checkedAt: now() };
  const st = await getState<{ domain: string; ok: boolean; url?: string }[]>("rss_status");
  if (!st) return { ...s, health: "missing", detail: "Runs on the first Inspire me" };
  const ok = st.value.filter((f) => f.ok).map((f) => f.domain);
  return { ...s, checkedAt: new Date(st.updated_at).toISOString(), health: ok.length ? "connected" : "erroring",
    detail: `${ok.length} of ${st.value.length} feeds responded${ok.length ? `: ${ok.join(", ")}` : ""}` };
}

function optional(key: string, name: string, role: string, envVars: string[]): ServiceStatus {
  return base(key, name, role, envVars, true) ?? { key, name, role, envVars, checkedAt: now(), health: "connected", detail: "Set" };
}

/** Lightweight live checks, cached for 10 minutes in app_state (Buffer's free plan has a request budget). */
export async function getIntegrationStatus(force = false): Promise<{ services: ServiceStatus[]; cachedAt: string | null }> {
  if (!force && hasDb()) {
    const cached = await getState<ServiceStatus[]>("integration_status");
    if (cached && Date.now() - new Date(cached.updated_at).getTime() < 10 * 60_000) return { services: cached.value, cachedAt: cached.updated_at };
  }
  const neon = await checkNeon();
  const rest = await Promise.all([checkGemini(), checkGroq(), checkBuffer(), checkGmail(), checkHubspot()]);
  const services = [
    neon, ...rest,
    neon.health === "connected" ? await checkAppsScript() : { ...(base("apps_script", "Apps Script", "Gmail reply sync, every 15 min", ["SYNC_SECRET"]) ?? { key: "apps_script", name: "Apps Script", role: "Gmail reply sync, every 15 min", envVars: ["SYNC_SECRET"], checkedAt: now(), health: "missing" as Health, detail: "Needs the database to record syncs" }) },
    await checkCompetitorRss(),
    optional("bluesky", "Bluesky", "Optional live replies", ["BLUESKY_HANDLE", "BLUESKY_APP_PASSWORD"]),
    optional("pollinations", "Pollinations token", "Optional: removes watermark and anonymous rate limit", ["POLLINATIONS_TOKEN"]),
  ];
  if (neon.health === "connected") await setState("integration_status", services).catch(() => {});
  return { services, cachedAt: null };
}
