"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { syncNow } from "@/app/actions/sync";

/** Every 60s while the tab is visible: sync (throttled server-side), then re-fetch the page so numbers and the sync time update. */
export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      await syncNow().catch(() => {});
      router.refresh();
    }, 60_000);
    return () => clearInterval(t);
  }, [router]);
  return null;
}
