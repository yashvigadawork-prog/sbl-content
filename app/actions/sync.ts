"use server";
import { syncIfStale } from "@/lib/sync";

/** Called by the 60-second page refresh; runs the full sync at most once a minute across all open tabs. */
export async function syncNow() {
  await syncIfStale();
}
