import { Suspense } from "react";
import { headers } from "next/headers";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { AutoRefresh } from "@/components/measure/AutoRefresh";
import { getOriginFilter, getState, listCampaignsLite } from "@/lib/state";
import { fmtDateTime } from "@/lib/format";

export async function AppShell({ children }: { children: React.ReactNode }) {
  if ((await headers()).get("x-public-page")) return <>{children}</>;
  const [campaigns, origin, sync] = await Promise.all([listCampaignsLite(), getOriginFilter(), getState("last_sync")]);
  return (
    <div className="flex min-h-dvh">
      <AutoRefresh />
      <Suspense fallback={<div className="hidden lg:block w-[264px] shrink-0 border-r border-line bg-surface-2" />}>
        <Sidebar />
      </Suspense>
      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar campaigns={campaigns} origin={origin} lastSync={sync ? fmtDateTime(sync.updated_at) : null} />
        <main className="flex-1 px-6 lg:px-10 py-8 max-w-[1440px] w-full">{children}</main>
      </div>
    </div>
  );
}
