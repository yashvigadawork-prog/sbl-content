"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Database, Trash2 } from "lucide-react";
import { Button } from "@/components/ui";
import { ApiError, postJSON } from "@/lib/api-client";

/** Load / Clear sample data (SAMPLE_DATA_SPEC). Clear removes only origin='sample' rows and the sample campaign. */
export function SampleDataControl({ loaded }: { loaded: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"load" | "clear" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  async function run(kind: "load" | "clear") {
    setBusy(kind); setErr(null);
    try {
      await postJSON("/api/seed-sample", {}, kind === "load" ? "POST" : "DELETE");
      router.refresh();
    } catch (e) {
      setErr(e instanceof ApiError ? `${e.service}: ${e.message}` : String(e));
    } finally { setBusy(null); }
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button size="sm" loading={busy === "load"} disabled={!!busy} onClick={() => run("load")}><Database className="size-4" />{loaded ? "Reload sample data" : "Load sample data"}</Button>
      {loaded && <Button size="sm" variant="ghost" loading={busy === "clear"} disabled={!!busy} onClick={() => run("clear")}><Trash2 className="size-4" />Clear sample data</Button>}
      {err && <span className="text-[13px] text-danger" role="alert">{err}</span>}
    </div>
  );
}
