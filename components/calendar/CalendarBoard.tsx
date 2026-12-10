"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Send, CalendarClock, Mail, Info, Trash2, Check } from "lucide-react";
import { Button, Card, ChannelLabel, StatusChip, ErrorState, EmptyState, buttonClasses } from "@/components/ui";
import { postJSON, ApiError } from "@/lib/api-client";
import { channelColor, ASSET_LABEL } from "@/lib/channels";
import { snap } from "@/lib/motion";
import { cn } from "@/lib/cn";
import { ASSET_TO_ANALYTICS, type Asset, type AssetChannel } from "@/types";

/** IST has no DST, so day maths is a fixed +05:30 offset. */
const IST_MS = 330 * 60_000;
const dayKey = (d: string | Date) => new Date(new Date(d).getTime() + IST_MS).toISOString().slice(0, 10);
const hhmm = (d: string) => new Date(new Date(d).getTime() + IST_MS).toISOString().slice(11, 16);
const atIST = (day: string, time: string) => new Date(`${day}T${time}:00+05:30`).toISOString();
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const dayLabel = (day: string) => new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));

const BUFFER: Partial<Record<AssetChannel, string>> = { linkedin: "LinkedIn", x_thread: "X", short_video: "Instagram (Story, cover image)" };
const DEFAULT_TIME = "09:30";

type Err = { service: string; message: string } | null;
const toErr = (e: unknown): Err => (e instanceof ApiError ? { service: e.service, message: e.message } : { service: "App", message: String(e) });

export function CalendarBoard({ campaignId, assets: initial, recipients }: {
  campaignId: string; assets: Asset[]; recipients: { key: "self" | "test" | "stakeholder"; label: string }[];
}) {
  const router = useRouter();
  const [assets, setAssets] = useState(initial);
  const [start, setStart] = useState(() => dayKey(new Date()));
  const [selected, setSelected] = useState<string | null>(initial[0]?.id ?? null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [err, setErr] = useState<Err>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [flown, setFlown] = useState<string | null>(null);

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(start, i)), [start]);
  const unplaced = assets.filter((a) => !a.scheduled_for);
  const byDay = (day: string) => assets.filter((a) => a.scheduled_for && dayKey(a.scheduled_for) === day).sort((a, b) => a.scheduled_for!.localeCompare(b.scheduled_for!));
  const sel = assets.find((a) => a.id === selected) ?? null;
  const patch = (id: string, p: Partial<Asset>) => setAssets((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x)));

  async function move(id: string, iso: string) {
    const a = assets.find((x) => x.id === id);
    if (!a || a.scheduled_for === iso) return;
    if (a.status === "sent" || a.status === "published") return setErr({ service: "App", message: "Sent assets stay where they went out." });
    setErr(null);
    const prev = a.scheduled_for;
    patch(id, { scheduled_for: iso });
    try {
      await postJSON("/api/schedule", { assetId: id, action: "move", dueAt: iso });
    } catch (e) {
      patch(id, { scheduled_for: prev }); // Buffer said no: snap back and say why.
      setErr(toErr(e));
    }
  }

  const dayAt = (x: number, y: number) =>
    (document.elementsFromPoint(x, y).find((el) => el instanceof HTMLElement && el.dataset.day) as HTMLElement | undefined)?.dataset.day ?? null;

  function drop(id: string, x: number, y: number) {
    setDragging(null); setOver(null);
    const day = dayAt(x, y);
    if (!day) return;
    const a = assets.find((v) => v.id === id);
    move(id, atIST(day, a?.scheduled_for ? hhmm(a.scheduled_for) : DEFAULT_TIME));
    setSelected(id);
  }
  const dragProps = { onStart: setDragging, onMove: (x: number, y: number) => setOver(dayAt(x, y)), onDrop: drop };

  async function run(label: string, fn: () => Promise<void>) {
    setErr(null); setBusy(label);
    try { await fn(); router.refresh(); } catch (e) { setErr(toErr(e)); } finally { setBusy(null); }
  }

  const schedule = (a: Asset) => run("schedule", async () => {
    const r = await postJSON<{ buffer_post_id: string; scheduled_for: string; channel: string; firstCommentInBody: boolean }>("/api/schedule", { assetId: a.id, action: "schedule", dueAt: a.scheduled_for });
    patch(a.id, { status: "scheduled", buffer_post_id: r.buffer_post_id, scheduled_for: r.scheduled_for, meta: { ...a.meta, buffer: { channel: r.channel, firstCommentInBody: r.firstCommentInBody } } });
    setFlown(a.id); setTimeout(() => setFlown(null), 900);
  });
  const unschedule = (a: Asset) => run("unschedule", async () => {
    await postJSON("/api/schedule", { assetId: a.id, action: "unschedule" });
    patch(a.id, { status: "approved", buffer_post_id: null });
  });
  const send = (a: Asset, to: string, subjectIndex: number) => run("send", async () => {
    await postJSON("/api/email/send", { assetId: a.id, to, subjectIndex });
    patch(a.id, { status: "sent", sent_at: new Date().toISOString() });
    setFlown(a.id); setTimeout(() => setFlown(null), 900);
  });

  if (!assets.length) {
    return <EmptyState icon={CalendarClock} title="Nothing approved yet" body="Approve assets on the Content step, then place them on the calendar here." action={<Link href={`/campaigns/${campaignId}/content`} className={buttonClasses("primary")}>Go to Content</Link>} />;
  }

  return (
    <LayoutGroup>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="sm" aria-label="Previous week" onClick={() => setStart(addDays(start, -7))}><ChevronLeft className="size-4" /></Button>
              <Button variant="ghost" size="sm" onClick={() => setStart(dayKey(new Date()))}>Today</Button>
              <Button variant="ghost" size="sm" aria-label="Next week" onClick={() => setStart(addDays(start, 7))}><ChevronRight className="size-4" /></Button>
              <span className="ml-2 text-[15px] font-medium text-ink">{dayLabel(days[0])} – {dayLabel(days[6])}</span>
            </div>
            <span className="text-[13px] text-ink-3">Times in IST · drag a card to another day</span>
          </div>

          {unplaced.length > 0 && (
            <Card className="p-4">
              <p className="mb-3 text-[13px] font-medium text-ink-2">Approved, not on the calendar yet: drag onto a day</p>
              <div className="flex flex-wrap gap-2">
                {unplaced.map((a) => <Chip key={a.id} a={a} selected={selected === a.id} dragging={dragging === a.id} flown={flown === a.id} onSelect={setSelected} {...dragProps} />)}
              </div>
            </Card>
          )}

          {err && <ErrorState service={err.service} message={err.message} />}

          <div className="overflow-x-auto">
            <div className="grid min-w-[840px] grid-cols-7 gap-2">
              {days.map((day) => {
                const today = day === dayKey(new Date());
                return (
                  <div
                    key={day}
                    data-day={day}
                    className={cn("min-h-[360px] rounded-xl border bg-surface p-2 transition-colors duration-150",
                      over === day ? "border-ink-3 bg-surface-2" : "border-line")}
                  >
                    <div className={cn("mb-2 px-1 text-[13px] font-medium", today ? "text-ink" : "text-ink-3")}>
                      {dayLabel(day)}{today && <span className="ml-1.5 text-[11px] uppercase tracking-wide">today</span>}
                    </div>
                    <div className="space-y-1.5">
                      {byDay(day).map((a) => <Chip key={a.id} a={a} selected={selected === a.id} dragging={dragging === a.id} flown={flown === a.id} onSelect={setSelected} {...dragProps} showTime />)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <aside className="xl:sticky xl:top-6 self-start">
          {sel ? (
            <Panel key={sel.id} a={sel} busy={busy} recipients={recipients} onMove={move} onSchedule={schedule} onUnschedule={unschedule} onSend={send} />
          ) : (
            <Card className="p-5 text-[14px] text-ink-3">Select a card to see its details.</Card>
          )}
        </aside>
      </div>
    </LayoutGroup>
  );
}

type XY = { clientX: number; clientY: number };
const xy = (e: MouseEvent | TouchEvent | PointerEvent): XY => ("changedTouches" in e ? e.changedTouches[0] : e);

/** Pointer drag (mouse, touch, pen); on release the card's layoutId springs it into its new column. */
function Chip({ a, selected, dragging, flown, onSelect, onStart, onMove, onDrop, showTime }: {
  a: Asset; selected: boolean; dragging: boolean; flown: boolean; onSelect: (id: string) => void;
  onStart: (id: string) => void; onMove: (x: number, y: number) => void; onDrop: (id: string, x: number, y: number) => void; showTime?: boolean;
}) {
  const { color } = channelColor(a.channel);
  const locked = a.status === "sent" || a.status === "published";
  return (
    <motion.div
      layout layoutId={a.id} transition={snap}
      drag={!locked} dragSnapToOrigin dragMomentum={false} dragElastic={1}
      onDragStart={() => onStart(a.id)}
      onDrag={(e) => { const p = xy(e); onMove(p.clientX, p.clientY); }}
      onDragEnd={(e) => { const p = xy(e); onDrop(a.id, p.clientX, p.clientY); }}
      whileDrag={{ scale: 1.04, zIndex: 50, boxShadow: "0 12px 28px rgb(0 0 0 / 0.25)" }}
      className={cn("relative rounded-lg", dragging && "pointer-events-none")}
    >
      <button
        type="button"
        onClick={() => onSelect(a.id)}
        className={cn("w-full min-w-[150px] rounded-lg border border-l-[3px] bg-surface px-2.5 py-2 text-left shadow-1 transition-[border-color,box-shadow] duration-150",
          locked ? "cursor-default" : "cursor-grab active:cursor-grabbing",
          selected ? "border-ink-3 ring-2 ring-ink/10" : "border-line hover:border-line-strong")}
        style={{ borderLeftColor: color }}
      >
        <span className="block truncate text-[13px] font-medium text-ink">{ASSET_LABEL[a.channel]}</span>
        <span className="mt-1 flex items-center justify-between gap-2 text-[12px] text-ink-3">
          {showTime && a.scheduled_for ? <span className="tabular-nums">{hhmm(a.scheduled_for)}</span> : <span />}
          <StatusIcon status={a.status} />
        </span>
      </button>
      <AnimatePresence>
        {flown && (
          <motion.span className="pointer-events-none absolute right-2 top-2 text-ink" initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
            animate={{ x: 40, y: -36, opacity: 0, rotate: -12 }} exit={{ opacity: 0 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>
            <Send className="size-4" />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function StatusIcon({ status }: { status: Asset["status"] }) {
  const map = { approved: [Check, "Approved"], scheduled: [CalendarClock, "Scheduled in Buffer"], sent: [Send, "Sent"], published: [Send, "Published"] } as const;
  const m = map[status as keyof typeof map];
  if (!m) return null;
  const [Icon, label] = m;
  return <span className="inline-flex items-center gap-1" title={label}><Icon className="size-3.5" aria-hidden /><span className="sr-only">{label}</span></span>;
}

function Panel({ a, busy, recipients, onMove, onSchedule, onUnschedule, onSend }: {
  a: Asset; busy: string | null; recipients: { key: "self" | "test" | "stakeholder"; label: string }[];
  onMove: (id: string, iso: string) => void; onSchedule: (a: Asset) => void; onUnschedule: (a: Asset) => void; onSend: (a: Asset, to: string, i: number) => void;
}) {
  const [day, setDay] = useState(a.scheduled_for ? dayKey(a.scheduled_for) : dayKey(new Date()));
  const [time, setTime] = useState(a.scheduled_for ? hhmm(a.scheduled_for) : DEFAULT_TIME);
  const [to, setTo] = useState(recipients[0]?.key ?? "self");
  const [subject, setSubject] = useState(0);
  const isEmail = a.channel.startsWith("email_");
  const buffer = BUFFER[a.channel];
  const locked = a.status === "sent" || a.status === "published";
  const changed = !a.scheduled_for || atIST(day, time) !== new Date(a.scheduled_for).toISOString();
  const links = (a.meta.links as Record<string, string> | undefined) ?? {};

  return (
    <Card accent={channelColor(a.channel).color} className="p-5 space-y-5">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <ChannelLabel channel={ASSET_TO_ANALYTICS[a.channel]} />
          <StatusChip status={a.status} />
        </div>
        <h3 className="text-[16px] font-semibold leading-snug text-ink">{ASSET_LABEL[a.channel]}</h3>
        <p className="line-clamp-3 text-[14px] text-ink-2">{a.hook ?? a.subject_lines?.[0]?.text ?? a.title ?? a.body?.slice(0, 160)}</p>
        {a.best_time && <p className="text-[13px] text-ink-3">Suggested: {a.best_time}</p>}
      </div>

      <div className="space-y-2">
        <p className="text-[13px] font-medium text-ink-2">{isEmail ? "Planned send time (IST)" : "Post time (IST)"}</p>
        <div className="flex gap-2">
          <input type="date" value={day} disabled={locked} onChange={(e) => setDay(e.target.value)} className="h-9 min-w-0 flex-1 rounded-md border border-line-strong bg-surface px-2 text-[14px] text-ink" />
          <input type="time" value={time} disabled={locked} onChange={(e) => setTime(e.target.value)} className="h-9 w-[104px] rounded-md border border-line-strong bg-surface px-2 text-[14px] text-ink tabular-nums" />
        </div>
        {changed && !locked && <Button size="sm" onClick={() => onMove(a.id, atIST(day, time))}>{a.scheduled_for ? "Move here" : "Place on calendar"}</Button>}
      </div>

      {buffer && (
        <div className="space-y-2 border-t border-line pt-4">
          <p className="text-[13px] font-medium text-ink-2">Buffer → {buffer}</p>
          {a.status === "approved" && (
            <Button variant="primary" className="w-full" loading={busy === "schedule"} disabled={!a.scheduled_for || !!busy} onClick={() => onSchedule(a)}>
              <CalendarClock className="size-4" /> Schedule in Buffer
            </Button>
          )}
          {a.status === "scheduled" && (
            <>
              <p className="text-[13px] text-ink-3">In the Buffer queue · post id <span className="font-mono">{a.buffer_post_id}</span>. Dragging the card moves it in Buffer too.</p>
              {(a.meta.buffer as { firstCommentInBody?: boolean } | undefined)?.firstCommentInBody && (
                <p className="flex gap-1.5 text-[12.5px] text-ink-2"><Info className="mt-0.5 size-3.5 shrink-0" />Buffer&apos;s free plan doesn&apos;t allow LinkedIn first comments, so the link went at the end of the post instead.</p>
              )}
              <Button variant="danger" size="sm" loading={busy === "unschedule"} disabled={!!busy} onClick={() => onUnschedule(a)}><Trash2 className="size-4" /> Remove from Buffer</Button>
            </>
          )}
          {a.channel === "short_video" && <p className="text-[12.5px] text-ink-3">The MP4 is rendered locally (Remotion), so Buffer gets the cover image as an Instagram Story.</p>}
          <p className="flex gap-1.5 text-[12.5px] text-ink-3"><Info className="mt-0.5 size-3.5 shrink-0" />Buffer&apos;s API can&apos;t read or reply to comments or DMs.</p>
        </div>
      )}

      {isEmail && (
        <div className="space-y-2 border-t border-line pt-4">
          <p className="text-[13px] font-medium text-ink-2">Send through Gmail</p>
          <label className="block text-[13px] text-ink-3">To
            <select value={to} onChange={(e) => setTo(e.target.value as typeof to)} className="mt-1 h-9 w-full rounded-md border border-line-strong bg-surface px-2 text-[14px] text-ink">
              {recipients.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
            </select>
          </label>
          {!!a.subject_lines?.length && (
            <label className="block text-[13px] text-ink-3">Subject
              <select value={subject} onChange={(e) => setSubject(Number(e.target.value))} className="mt-1 h-9 w-full rounded-md border border-line-strong bg-surface px-2 text-[14px] text-ink">
                {a.subject_lines.map((s, i) => <option key={i} value={i}>{s.text}</option>)}
              </select>
            </label>
          )}
          <Button variant="primary" className="w-full" loading={busy === "send"} disabled={!!busy || !recipients.length} onClick={() => onSend(a, to, subject)}>
            <Mail className="size-4" /> {a.status === "sent" ? "Send again" : "Send now"}
          </Button>
          <p className="text-[12.5px] text-ink-3">Only our own inboxes are offered. The footer carries <span className="font-mono">Ref: SBL-{links.main_cta?.split("/r/")[1] ?? "…"}</span> and an unsubscribe line.</p>
          {a.sent_at && <p className="text-[12.5px] text-ink-3">Last sent {new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(a.sent_at))} IST</p>}
        </div>
      )}

      {!buffer && !isEmail && (
        <p className="flex gap-1.5 border-t border-line pt-4 text-[13px] text-ink-3"><Info className="mt-0.5 size-3.5 shrink-0" />
          {a.channel === "paid_ads" ? "Ads aren't placed from here: copy the variants into your ad manager. The calendar keeps the planned date." : "Publish the blog on sbl.so from the Content step's copy buttons. The calendar keeps the planned date."}
        </p>
      )}

      {links.main_cta && (
        <p className="text-[12.5px] text-ink-3">Tracking link: <a href={links.main_cta} target="_blank" rel="noreferrer" className="font-mono text-ink-2 underline underline-offset-2">{links.main_cta.replace(/^https?:\/\//, "")}</a></p>
      )}
    </Card>
  );
}
