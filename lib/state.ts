import { cookies } from "next/headers";
import { sql, hasDb } from "./db";
import type { OriginFilter } from "@/types";

export const ORIGIN_COOKIE = "sbl_origin";

export async function getOriginFilter(): Promise<OriginFilter> {
  const v = (await cookies()).get(ORIGIN_COOKIE)?.value;
  return v === "live" || v === "sample" ? v : "all";
}

/** SQL fragment helper: which origins the current filter includes. */
export function originsFor(filter: OriginFilter): ("live" | "sample")[] {
  return filter === "all" ? ["live", "sample"] : [filter];
}

export async function getState<T = unknown>(key: string): Promise<{ value: T; updated_at: string } | null> {
  if (!hasDb()) return null;
  try {
    const rows = await sql`select value, updated_at from app_state where key = ${key}`;
    return (rows[0] as { value: T; updated_at: string }) ?? null;
  } catch {
    return null;
  }
}

export async function setState(key: string, value: unknown) {
  await sql`insert into app_state (key, value, updated_at) values (${key}, ${JSON.stringify(value)}, now())
    on conflict (key) do update set value = excluded.value, updated_at = now()`;
}

export async function listCampaignsLite(): Promise<{ id: string; title: string }[]> {
  if (!hasDb()) return [];
  try {
    const rows = await sql`select id, coalesce(title, 'Untitled campaign') as title from campaigns order by created_at desc limit 30`;
    return rows as { id: string; title: string }[];
  } catch {
    return [];
  }
}
