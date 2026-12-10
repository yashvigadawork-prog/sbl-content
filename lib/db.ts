import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

let client: NeonQueryFunction<false, false> | null = null;

/** Lazily created so builds and pages without DATABASE_URL don't crash at import time. */
function getClient() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  client ??= neon(process.env.DATABASE_URL);
  return client;
}

/** Retry once on a transient connection failure (the query never reached the database, so it's safe to resend). */
async function withRetry<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (e) {
    const msg = String((e as { sourceError?: unknown })?.sourceError ?? e);
    if (!/fetch failed|ConnectTimeout|ECONNRESET|UND_ERR/i.test(msg)) throw e;
    await new Promise((r) => setTimeout(r, 500));
    return run();
  }
}

/** `sql` tagged template: parameterised queries only. */
export function sql(strings: TemplateStringsArray, ...values: unknown[]) {
  return withRetry(() => getClient()(strings, ...values) as Promise<Record<string, unknown>[]>);
}

/** Plain query with $1 placeholders, for dynamic SQL that can't be a template. */
export function query(text: string, params: unknown[] = []) {
  return withRetry(() => getClient().query(text, params) as Promise<Record<string, unknown>[]>);
}

export const hasDb = () => Boolean(process.env.DATABASE_URL);
