"use client";
import { useRouter, usePathname } from "next/navigation";
import { useTransition } from "react";
import { RefreshCw } from "lucide-react";
import { Segmented } from "@/components/ui/Segmented";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import type { OriginFilter } from "@/types";

const ORIGIN_COOKIE = "sbl_origin";

export function TopBar({ campaigns, origin, lastSync }: {
  campaigns: { id: string; title: string }[]; origin: OriginFilter; lastSync: string | null;
}) {
  const router = useRouter();
  const path = usePathname();
  const [pending, start] = useTransition();
  const currentId = path.match(/^\/campaigns\/([0-9a-f-]{36})/)?.[1] ?? "";

  function setOrigin(v: OriginFilter) {
    document.cookie = `${ORIGIN_COOKIE}=${v}; path=/; max-age=31536000; samesite=lax`;
    start(() => router.refresh());
  }

  return (
    <header className="print:hidden sticky top-0 z-20 flex flex-wrap items-center gap-3 h-auto min-h-16 px-6 py-3 border-b border-line bg-bg/90 backdrop-blur-sm">
      <label className="flex items-center gap-2 min-w-0">
        <span className="sr-only">Campaign</span>
        <select
          value={currentId}
          onChange={(e) => e.target.value && router.push(`/campaigns/${e.target.value}/plan`)}
          className="h-9 max-w-[22rem] truncate rounded-lg border border-line-strong bg-surface px-3 pr-8 text-[14.5px] text-ink shadow-1"
        >
          <option value="">{campaigns.length ? "Switch campaign…" : "No campaigns yet"}</option>
          {campaigns.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
      </label>
      <div className="ml-auto flex items-center gap-3">
        <Segmented<OriginFilter>
          size="sm"
          label="Data origin"
          value={origin}
          onChange={setOrigin}
          options={[
            { value: "live", label: "Live", hint: "Only live rows" },
            { value: "sample", label: "Sample", hint: "Only sample rows" },
            { value: "all", label: "All", hint: "Live and sample, labelled" },
          ]}
        />
        <span className="hidden md:inline-flex items-center gap-1.5 text-[13.5px] text-ink-3 tnum" title="Last time /api/sync ran">
          <RefreshCw className={pending ? "size-3.5 animate-spin" : "size-3.5"} aria-hidden />
          {lastSync ? `Synced ${lastSync}` : "Not synced yet"}
        </span>
        <ThemeToggle />
      </div>
    </header>
  );
}
