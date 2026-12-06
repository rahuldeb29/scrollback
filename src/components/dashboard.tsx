"use client";
import Link from "next/link";
import { creatorRef, personRef } from "@/lib/avatars/service";
import { useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { computeStats, type Stats } from "@/lib/analytics";
import { MONTHS, MONTHS_LONG, WEEKDAYS, formatDayKey, formatHour, yearRange } from "@/lib/analytics/dates";
import { listFriends } from "@/lib/friendship";
import { ownerName, setFriend, useApp, useStats } from "@/lib/store";
import type { DateRange, Metric, MetricStatus } from "@/lib/types";
import { AppBar, ClearDataButton } from "./site";
import { OwnerChooser, PersistToggle, ScreenTimeField, YearSelect } from "./controls";
import { BarChart, Heatmap, RankBars } from "./charts";
import { StatusPill, StickerLink } from "./ui";
import { useStoryData } from "@/lib/use-story";
import { LazyAvatar, ProfilePhotosPanel } from "./profile-photos";

const n = (x: number) => Math.round(x).toLocaleString("en-US");
const SECTIONS = [
  ["overview", "Overview"],
  ["activity", "Activity"],
  ["reels", "Reels & videos"],
  ["creators", "Creators"],
  ["messages", "Messages"],
  ["friends", "Friends"],
  ["followers", "Followers"],
  ["content", "Content"],
  ["coverage", "Coverage & definitions"],
] as const;

const toInput = (ts: number) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const fromInput = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d).getTime();
};

export function Dashboard() {
  const app = useApp();
  const router = useRouter();
  const yearStats = useStats();
  const story = useStoryData();
  const [custom, setCustom] = useState<{ from: string; to: string } | null>(null);
  const [now] = useState(() => Date.now());
  const owner = ownerName(app);

  const yr = app.year ?? new Date().getFullYear();
  const bounds = yearRange(yr);
  const customRange: DateRange | null = useMemo(() => {
    if (!custom?.from || !custom?.to) return null;
    const start = fromInput(custom.from);
    const end = fromInput(custom.to) + 86_400_000;
    return end > start ? { start: Math.max(start, bounds.start), end: Math.min(end, bounds.end) } : null;
  }, [custom, bounds.start, bounds.end]);

  const stats: Stats | null = useMemo(() => {
    if (!app.archive || !customRange) return yearStats;
    return computeStats(app.archive, { year: yr, range: customRange, ownerName: owner, screenTime: app.screenTime, now });
  }, [app.archive, customRange, yearStats, yr, owner, app.screenTime, now]);

  if (!stats || !app.archive) return null;
  const a = app.archive;
  const range = stats.range;

  return (
    <div className="min-h-dvh bg-ink text-white">
      <AppBar title="Stats" />
      <main id="main" className="mx-auto max-w-[1440px] px-4 pb-24 pt-8 md:px-8">
        <header className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="label-caps text-acid">Your dashboard</p>
            <h1 className="poster text-[clamp(2.8rem,7vw,5.5rem)]">
              {customRange ? `${formatDayKey(toInput(range.start))} – ${formatDayKey(toInput(range.end - 1))}` : `Your ${yr} in data`}
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-white/70">
              Every number shows where it came from. <StatusLegend /> Missing data is shown as unavailable, never as zero.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-3 rounded-2xl border-[3px] border-white/15 p-3">
            <YearSelect />
            <fieldset className="flex flex-wrap items-end gap-2 text-sm">
              <legend className="sr-only">Custom date range</legend>
              <label className="flex flex-col font-grotesk text-xs font-bold uppercase">
                From
                <input
                  type="date"
                  min={toInput(bounds.start)}
                  max={toInput(bounds.end - 1)}
                  value={custom?.from ?? ""}
                  onChange={(e) => setCustom({ from: e.target.value, to: custom?.to ?? toInput(bounds.end - 1) })}
                  className="rounded-lg border-2 border-ink bg-white px-2 py-1 font-sans text-sm text-ink"
                />
              </label>
              <label className="flex flex-col font-grotesk text-xs font-bold uppercase">
                To
                <input
                  type="date"
                  min={toInput(bounds.start)}
                  max={toInput(bounds.end - 1)}
                  value={custom?.to ?? ""}
                  onChange={(e) => setCustom({ from: custom?.from ?? toInput(bounds.start), to: e.target.value })}
                  className="rounded-lg border-2 border-ink bg-white px-2 py-1 font-sans text-sm text-ink"
                />
              </label>
              {custom && (
                <button type="button" onClick={() => setCustom(null)} className="pb-1 text-sm underline underline-offset-4">
                  Whole year
                </button>
              )}
            </fieldset>
          </div>
        </header>

        <nav aria-label="Dashboard sections" className="no-scrollbar sticky top-[64px] z-30 -mx-4 mt-6 flex gap-2 overflow-x-auto bg-ink/95 px-4 py-3 backdrop-blur md:-mx-8 md:px-8">
          {SECTIONS.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="shrink-0 rounded-full border-2 border-white/20 px-3 py-1 font-grotesk text-sm font-bold uppercase hover:border-acid hover:text-acid">
              {label}
            </a>
          ))}
        </nav>

        <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="flex min-w-0 flex-col gap-10">
            {/* Overview */}
            <Section id="overview" title="Overview">
              <Tiles>
                <Tile label="Total likes" m={stats.likes.total} />
                <Tile label="Messages sent" m={stats.messages.sent} />
                <Tile label="Videos watched" m={stats.reels.videoViews} />
                <Tile label="Posts saved" m={stats.content.saved} />
                <Tile label="Active days" m={stats.activity.activeDays} suffix={` / ${stats.days}`} />
                <Tile label="Peak hour" m={stats.activity.peakHour} format={(v) => formatHour(v)} />
                <Tile label="Followers" m={stats.social.followers} />
                <Tile label="Screen time (est.)" m={stats.screen as Metric<{ minutes: number }>} format={(v) => `${n(v.minutes)} min`} />
              </Tiles>
              <div className="mt-4 flex flex-wrap gap-3">
                <StickerLink href="/wrapped" tone="acid" size="sm">
                  ▶ Play Wrapped
                </StickerLink>
                <StickerLink href="/share?card=recap" tone="pink" size="sm">
                  Share recap
                </StickerLink>
              </div>
            </Section>

            {/* Activity */}
            <Section id="activity" title="Activity">
              <Card>
                <Heatmap daily={stats.activity.daily} start={range.start} end={range.end} />
              </Card>
              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                <Card>
                  <BarChart title="By month" labels={MONTHS} values={stats.activity.monthly} unit=" actions" highlight={stats.activity.mostActiveMonth.value ?? undefined} />
                </Card>
                <Card>
                  <BarChart title="By hour" labels={Array.from({ length: 24 }, (_, h) => formatHour(h))} values={stats.activity.hourly} unit=" actions" tickEvery={6} highlight={stats.activity.peakHour.value ?? undefined} />
                </Card>
                <Card>
                  <BarChart title="By weekday" labels={WEEKDAYS.map((w) => w.slice(0, 3))} values={stats.activity.weekdays} unit=" actions" height={140} highlight={stats.activity.mostActiveWeekday.value ?? undefined} />
                </Card>
                <Tiles cols={2}>
                  <Tile label="Longest streak" m={stats.activity.longestStreak} format={(s) => `${s.days} days`} />
                  <Tile label="Busiest day" m={stats.activity.mostActiveDay} format={(d) => formatDayKey(d.date)} sub={(d) => `${n(d.count)} actions`} />
                  <Tile label="Late-night share" m={stats.activity.lateNightPct} format={(v) => `${Math.round(v)}%`} />
                  <Tile label="Sessions (est.)" m={stats.activity.sessions} />
                </Tiles>
              </div>
            </Section>

            {/* Reels */}
            <Section id="reels" title="Reels & videos">
              {stats.reels.videoViews.note && <Notice>{stats.reels.videoViews.note} Projections below extend that sample to a full year and are clearly estimates.</Notice>}
              <Tiles>
                <Tile label="Videos watched (recorded)" m={stats.reels.videoViews} />
                <Tile label="Identifiable reels" m={stats.reels.identifiableReelViews} />
                <Tile label="Avg per day" m={stats.reels.avgDailyViews} />
                <Tile label="Projected per year" m={stats.reels.projectedAnnualViews} />
                <Tile label="Thumb distance" m={stats.reels.thumbKm} format={(v) => `${v.toFixed(1)} km`} />
                <Tile label="Reels you shared" m={stats.reels.reelsShared} />
                <Tile label="Reels you received" m={stats.reels.reelsReceived} />
                <Tile label="Posts viewed" m={stats.reels.postViews} />
              </Tiles>
              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                <Card>
                  <h3 className="mb-3 font-grotesk text-lg font-extrabold uppercase">Most-watched creators</h3>
                  <RankBars items={hidden(stats.reels.topViewedCreators.value ?? [], app.share.hideUsernames, "@")} />
                </Card>
                <Card>
                  <h3 className="mb-3 font-grotesk text-lg font-extrabold uppercase">Reel exchange</h3>
                  <dl className="grid grid-cols-2 gap-3 text-sm">
                    <dt className="text-white/60">Top recipient</dt>
                    <dd className="text-right font-bold">{stats.reels.topReelRecipient.value ? `${maskName(stats.reels.topReelRecipient.value.name, app.share.hideUsernames)} · ${n(stats.reels.topReelRecipient.value.count)}` : "—"}</dd>
                    <dt className="text-white/60">Top sender</dt>
                    <dd className="text-right font-bold">{stats.reels.topReelSender.value ? `${maskName(stats.reels.topReelSender.value.name, app.share.hideUsernames)} · ${n(stats.reels.topReelSender.value.count)}` : "—"}</dd>
                    <dt className="text-white/60">Busiest viewing day</dt>
                    <dd className="text-right font-bold">{stats.reels.busiestViewingDay.value ? formatDayKey(stats.reels.busiestViewingDay.value.date) : "—"}</dd>
                    <dt className="text-white/60">Peak viewing hour</dt>
                    <dd className="text-right font-bold">{stats.reels.peakViewingHour.value !== null ? formatHour(stats.reels.peakViewingHour.value) : "—"}</dd>
                  </dl>
                </Card>
              </div>
            </Section>

            {/* Creators */}
            <Section id="creators" title="Creators">
              <Tiles>
                <Tile label="Post likes" m={stats.likes.postLikes} />
                <Tile label="Story likes" m={stats.likes.storyLikes} />
                <Tile label="Comments" m={stats.likes.comments} />
                <Tile label="Unique creators" m={stats.likes.uniqueCreators} />
              </Tiles>
              <Card className="mt-4">
                <CreatorTable stats={stats} hide={app.share.hideUsernames} archive={a} />
              </Card>
            </Section>

            {/* Messages */}
            <Section id="messages" title="Messages">
              {!stats.messages.ownerResolved && a.present.messages && (
                <div className="mb-4">
                  <OwnerChooser />
                </div>
              )}
              <Tiles>
                <Tile label="Sent" m={stats.messages.sent} />
                <Tile label="Received" m={stats.messages.received} />
                <Tile label="Active chats" m={stats.messages.activeConversations} />
                <Tile label="Words typed" m={stats.messages.words} />
                <Tile label="Emoji used" m={stats.messages.emojiTotal} />
                <Tile label="Voice notes" m={stats.messages.voice} />
                <Tile label="Photos sent" m={stats.messages.photos} />
                <Tile label="Median reply" m={stats.messages.replyMinutes} format={(v) => (v < 60 ? `${Math.round(v)} min` : `${(v / 60).toFixed(1)} h`)} />
                <Tile label="Calls" m={stats.messages.calls} format={(c) => n(c.count)} sub={(c) => `${n(c.seconds / 60)} min total`} />
                <Tile label="Reactions sent" m={stats.messages.reactionsSent} />
                <Tile label="Busiest day" m={stats.messages.busiestDay} format={(d) => formatDayKey(d.date)} sub={(d) => `${n(d.count)} sent`} />
                <Tile label="Message streak" m={stats.messages.longestStreak} format={(s) => `${s.days} days`} />
              </Tiles>
              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                <Card>
                  <h3 className="mb-3 font-grotesk text-lg font-extrabold uppercase">Emoji distribution</h3>
                  <RankBars items={stats.messages.topEmojis.value ?? []} emoji />
                </Card>
                <Card>
                  <TopWords words={stats.messages.topWords.value ?? []} />
                </Card>
              </div>
            </Section>

            {/* Friends */}
            <Section id="friends" title="Friends">
              <Card>
                <FriendsTable
                  archive={a}
                  owner={owner}
                  range={range}
                  hide={app.share.hideUsernames}
                  onWrap={(id) => {
                    setFriend(id);
                    router.push("/friendship");
                  }}
                />
              </Card>
            </Section>

            {/* Followers */}
            <Section id="followers" title="Followers">
              <Tiles>
                <Tile label="Followers" m={stats.social.followers} />
                <Tile label="Following" m={stats.social.following} />
                <Tile label="Mutuals" m={stats.social.mutuals} />
                <Tile label={`New following in ${yr}`} m={stats.social.newFollowing} />
              </Tiles>
              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                <Card>
                  <ListTable title="Don't follow you back" items={stats.social.notFollowingBack.value} hide={app.share.hideUsernames} />
                </Card>
                <Card>
                  <ListTable title="You don't follow back" items={stats.social.youDontFollowBack.value} hide={app.share.hideUsernames} />
                </Card>
              </div>
              <p className="mt-2 text-xs text-white/55">Follower lists are a snapshot from when the export was created, not a history.</p>
            </Section>

            {/* Content */}
            <Section id="content" title="Content">
              <Tiles>
                <Tile label="Posts" m={stats.content.posts} />
                <Tile label="Stories" m={stats.content.stories} />
                <Tile label="Reels" m={stats.content.reels} />
                <Tile label="Saved" m={stats.content.saved} />
                <Tile label="Collections" m={stats.content.collections} />
                <Tile label="Top posting month" m={stats.content.topPostingMonth} format={(v) => MONTHS_LONG[v]} />
                <Tile label="Top posting hour" m={stats.content.topPostingHour} format={(v) => formatHour(v)} />
                <Tile label="Posting streak" m={stats.content.postingStreak} format={(s) => `${s.days} days`} />
              </Tiles>
            </Section>

            {/* Coverage */}
            <Section id="coverage" title="Coverage & definitions">
              <Card>
                <h3 className="font-grotesk text-lg font-extrabold uppercase">What your export contains</h3>
                <ul className="mt-3 grid gap-2 md:grid-cols-2">
                  {stats.coverage.map((c) => (
                    <li key={c.area} className="flex items-start gap-3 rounded-xl bg-white/5 p-3">
                      <StatusPill status={c.status} className="mt-0.5 shrink-0" />
                      <span>
                        <b>{c.area}</b>
                        <span className="block text-sm text-white/65">{c.note}</span>
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-sm text-white/60">
                  {a.files.length} files read · {a.files.filter((f) => f.kind !== "unknown").length} recognised
                  {a.warnings.length > 0 && ` · ${a.warnings.length} warning${a.warnings.length > 1 ? "s" : ""}`}
                </p>
                {a.warnings.length > 0 && (
                  <details className="mt-2 text-sm text-white/70">
                    <summary className="cursor-pointer">Show warnings</summary>
                    <ul className="mt-2 list-disc pl-5">
                      {a.warnings.slice(0, 30).map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </details>
                )}
              </Card>
              <Card className="mt-4">
                <Definitions stats={stats} />
              </Card>
            </Section>
          </div>

          {/* Settings rail */}
          <aside className="flex flex-col gap-4 xl:sticky xl:top-[130px] xl:self-start" aria-label="Settings">
            <div className="rounded-[22px] border-[3px] border-ink bg-lav p-4 text-ink">
              <ScreenTimeField />
            </div>
            {a.owner.candidates.length > 0 && <OwnerChooser compact />}
            {story && <ProfilePhotosPanel d={story} />}
            <div className="rounded-[22px] border-[3px] border-white/15 p-4">
              <PersistToggle />
              <div className="mt-4 border-t border-white/10 pt-4">
                <p className="mb-2 text-sm text-white/70">Done? Remove everything from this browser.</p>
                <ClearDataButton />
              </div>
            </div>
            <div className="rounded-[22px] border-[3px] border-ink bg-acid p-4 text-ink">
              <p className="grotesk text-xl">More from your data</p>
              <ul className="mt-2 flex flex-col gap-1 font-semibold underline-offset-4">
                <li>
                  <Link href="/meme-personality" className="hover:underline">→ What meme are you?</Link>
                </li>
                <li>
                  <Link href="/friendship" className="hover:underline">→ Friendship Wrapped</Link>
                </li>
                <li>
                  <Link href="/roast" className="hover:underline">→ Roast my Instagram</Link>
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}

// ───────────────────────────── building blocks ─────────────────────────────

function StatusLegend() {
  return (
    <span className="inline-flex flex-wrap items-center gap-1 align-middle">
      {(["recorded", "calculated", "estimated", "partial", "unavailable"] as MetricStatus[]).map((s) => (
        <StatusPill key={s} status={s} />
      ))}
    </span>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-36">
      <h2 id={`${id}-h`} className="grotesk mb-4 text-3xl md:text-4xl">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-[22px] border-[3px] border-white/12 bg-white/[.04] p-4 md:p-5 ${className ?? ""}`}>{children}</div>;
}

function Tiles({ children, cols }: { children: ReactNode; cols?: 2 }) {
  return <div className={`grid gap-3 ${cols === 2 ? "grid-cols-2" : "grid-cols-2 md:grid-cols-4"}`}>{children}</div>;
}

function Notice({ children }: { children: ReactNode }) {
  return <p className="mb-4 rounded-2xl border-[3px] border-tang bg-tang/15 p-3 text-sm">{children}</p>;
}

function Tile<T>({ label, m, format, sub, suffix }: { label: string; m: Metric<T>; format?: (v: T) => string; sub?: (v: T) => string; suffix?: string }) {
  const v = m.value;
  const text = v === null ? "—" : format ? format(v) : typeof v === "number" ? n(v) : String(v);
  return (
    <div className="group relative flex min-h-[118px] flex-col rounded-[18px] border-[3px] border-ink bg-white/[.06] p-3.5" data-testid="metric-tile">
      <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
        <span className="min-w-0 text-xs font-bold uppercase tracking-wide text-white/70">{label}</span>
        <StatusPill status={m.status} className="shrink-0" />
      </div>
      <span className={`mt-auto font-grotesk font-extrabold leading-none ${v === null ? "text-2xl text-white/40" : "text-[clamp(1.5rem,2.6vw,2.2rem)]"}`}>
        {text}
        {v !== null && suffix && <span className="text-base text-white/50">{suffix}</span>}
      </span>
      {v !== null && sub && <span className="mt-1 text-xs text-white/60">{sub(v)}</span>}
      <details className="mt-1 text-[11px] text-white/60">
        <summary className="cursor-pointer select-none hover:text-white">How it&apos;s calculated</summary>
        <p className="mt-1">{m.method}</p>
        <p className="mt-1 text-white/45">Source: {m.source}</p>
        {m.note && <p className="mt-1 text-tang">{m.note}</p>}
      </details>
    </div>
  );
}

function maskName(name: string, hide: boolean, i = 0) {
  return hide ? `Hidden #${i + 1}` : name;
}
function hidden(items: { name: string; count: number }[], hide: boolean, prefix = "") {
  return items.map((it, i) => ({ ...it, name: hide ? `Hidden #${i + 1}` : `${prefix}${it.name}` }));
}

type SortDir = "asc" | "desc";
function useSort<K extends string>(initial: K) {
  const [key, setKey] = useState<K>(initial);
  const [dir, setDir] = useState<SortDir>("desc");
  const toggle = (k: K) => {
    if (k === key) setDir(dir === "asc" ? "desc" : "asc");
    else {
      setKey(k);
      setDir(k === ("name" as K) ? "asc" : "desc");
    }
  };
  return { key, dir, toggle };
}

function SortTh<K extends string>({ k, sort, children, right, className }: { k: K; sort: { key: K; dir: SortDir; toggle: (k: K) => void }; children: ReactNode; right?: boolean; className?: string }) {
  const on = sort.key === k;
  return (
    <th scope="col" aria-sort={on ? (sort.dir === "asc" ? "ascending" : "descending") : "none"} className={`py-2 ${right ? "text-right" : "text-left"} ${className ?? ""}`}>
      <button type="button" onClick={() => sort.toggle(k)} className={`font-grotesk text-xs font-extrabold uppercase ${on ? "text-acid" : "text-white/70 hover:text-white"}`}>
        {children} {on ? (sort.dir === "asc" ? "↑" : "↓") : ""}
      </button>
    </th>
  );
}

function SearchBox({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <label className="block">
      <span className="sr-only">{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={label} className="w-full rounded-xl border-2 border-white/20 bg-white/5 px-3 py-2 text-sm placeholder:text-white/40 focus:border-acid" />
    </label>
  );
}

function CreatorTable({ archive, stats, hide }: { archive: NonNullable<ReturnType<typeof useApp>["archive"]>; stats: Stats; hide: boolean }) {
  const hidePhotos = useApp().share.hidePhotos;
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(25);
  const sort = useSort<"name" | "likes" | "comments" | "saved" | "views">("likes");
  const rows = useMemo(() => {
    const { start, end } = stats.range;
    const inR = (ts: number) => ts >= start && ts < end;
    const m = new Map<string, { name: string; likes: number; comments: number; saved: number; views: number }>();
    const get = (c: string) => m.get(c) ?? (m.set(c, { name: c, likes: 0, comments: 0, saved: 0, views: 0 }), m.get(c)!);
    for (const r of archive.likes) if (r.creator && inR(r.ts)) get(r.creator).likes++;
    for (const r of archive.comments) if (r.mediaOwner && inR(r.ts)) get(r.mediaOwner).comments++;
    for (const r of archive.saved) if (r.creator && inR(r.ts)) get(r.creator).saved++;
    for (const r of archive.videosWatched) if (r.creator && inR(r.ts)) get(r.creator).views++;
    return [...m.values()];
  }, [archive, stats.range]);
  const sorted = useMemo(() => {
    const list = rows.filter((r) => !q || (!hide && r.name.toLowerCase().includes(q.toLowerCase())));
    const k = sort.key;
    list.sort((x, y) => (k === "name" ? x.name.localeCompare(y.name) : x[k] - y[k]) * (sort.dir === "asc" ? 1 : -1));
    return list;
  }, [rows, q, sort.key, sort.dir, hide]);
  if (!rows.length) return <p className="text-sm text-white/60">No creator interactions recorded in this period.</p>;
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-grotesk text-lg font-extrabold uppercase">All creators ({n(rows.length)})</h3>
        <div className="w-full sm:w-64">
          <SearchBox value={q} onChange={setQ} label="Search creators" />
        </div>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-sm sm:min-w-[520px]">
          <thead className="border-b border-white/15">
            <tr>
              <SortTh k="name" sort={sort}>Creator</SortTh>
              <SortTh k="likes" sort={sort} right>Likes</SortTh>
              <SortTh k="comments" sort={sort} right className="hidden sm:table-cell">Comments</SortTh>
              <SortTh k="saved" sort={sort} right className="hidden sm:table-cell">Saved</SortTh>
              <SortTh k="views" sort={sort} right>Watched</SortTh>
            </tr>
          </thead>
          <tbody>
            {sorted.slice(0, limit).map((r, i) => (
              <tr key={r.name} className="border-b border-white/5">
                <td className="py-2 font-semibold">
                  <span className="flex items-center gap-2">
                    <LazyAvatar who={creatorRef(r.name)} hidden={hide || hidePhotos} />
                    <span className="min-w-0 max-w-[34vw] truncate sm:max-w-none">{hide ? `Hidden #${i + 1}` : `@${r.name}`}</span>
                  </span>
                </td>
                <td className="py-2 pl-2 text-right tabular-nums">{n(r.likes)}</td>
                <td className="py-2 pl-2 text-right tabular-nums hidden sm:table-cell">{n(r.comments)}</td>
                <td className="py-2 pl-2 text-right tabular-nums hidden sm:table-cell">{n(r.saved)}</td>
                <td className="py-2 pl-2 text-right tabular-nums">{n(r.views)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sorted.length > limit && (
        <button type="button" onClick={() => setLimit(limit + 50)} className="mt-3 text-sm font-bold underline underline-offset-4">
          Show more ({n(sorted.length - limit)} left)
        </button>
      )}
    </div>
  );
}

function FriendsTable({ archive, owner, range, hide, onWrap }: { archive: NonNullable<ReturnType<typeof useApp>["archive"]>; owner: string | null; range: DateRange; hide: boolean; onWrap: (id: string) => void }) {
  const hidePhotos = useApp().share.hidePhotos;
  const [q, setQ] = useState("");
  const sort = useSort<"name" | "total" | "mine" | "theirs">("total");
  const rows = useMemo(() => {
    const friends = listFriends(archive, owner, range);
    return friends.map((f) => {
      const c = archive.conversations.find((x) => x.id === f.id)!;
      const mine = c.messages.filter((m) => m.ts >= range.start && m.ts < range.end && m.sender === owner).length;
      return { ...f, mine, theirs: f.total - mine };
    });
  }, [archive, owner, range]);
  const sorted = useMemo(() => {
    const list = rows.filter((r) => !q || (!hide && r.name.toLowerCase().includes(q.toLowerCase())));
    const k = sort.key;
    list.sort((x, y) => (k === "name" ? x.name.localeCompare(y.name) : x[k] - y[k]) * (sort.dir === "asc" ? 1 : -1));
    return list;
  }, [rows, q, sort.key, sort.dir, hide]);
  if (!archive.present.messages) return <p className="text-sm text-white/60">Your export doesn&apos;t include messages.</p>;
  if (!owner) return <p className="text-sm text-white/60">Tell us which name is you (in the Messages section) to see per-friend stats.</p>;
  if (!rows.length) return <p className="text-sm text-white/60">No one-to-one chats in this period.</p>;
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-grotesk text-lg font-extrabold uppercase">One-to-one chats ({rows.length})</h3>
        <div className="w-full sm:w-64">
          <SearchBox value={q} onChange={setQ} label="Search friends" />
        </div>
      </div>
      <div className="mt-3 max-h-[480px] overflow-auto">
        <table className="w-full text-sm sm:min-w-[520px]">
          <thead className="sticky top-0 border-b border-white/15 bg-ink">
            <tr>
              <SortTh k="name" sort={sort}>Friend</SortTh>
              <SortTh k="total" sort={sort} right>Messages</SortTh>
              <SortTh k="mine" sort={sort} right className="hidden sm:table-cell">From you</SortTh>
              <SortTh k="theirs" sort={sort} right className="hidden sm:table-cell">From them</SortTh>
              <th className="py-2" aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {sorted.map((r, i) => (
              <tr key={r.id} className="border-b border-white/5">
                <td className="py-2 font-semibold">
                  <span className="flex items-center gap-2">
                    <LazyAvatar who={personRef(r.name)} hidden={hide || hidePhotos} />
                    <span className="min-w-0 max-w-[38vw] truncate sm:max-w-none">{hide ? `Friend #${i + 1}` : r.name}</span>
                  </span>
                </td>
                <td className="py-2 pl-2 text-right tabular-nums">{n(r.total)}</td>
                <td className="py-2 pl-2 text-right tabular-nums hidden sm:table-cell">{n(r.mine)}</td>
                <td className="py-2 pl-2 text-right tabular-nums hidden sm:table-cell">{n(r.theirs)}</td>
                <td className="py-2 pl-2 text-right">
                  <button type="button" onClick={() => onWrap(r.id)} className="rounded-full border-2 border-pink px-2.5 py-0.5 text-xs font-bold text-pink hover:bg-pink hover:text-ink">
                    Wrap it
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ListTable({ title, items, hide }: { title: string; items: string[] | null; hide: boolean }) {
  const hidePhotos = useApp().share.hidePhotos;
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(30);
  if (items === null) {
    return (
      <>
        <h3 className="font-grotesk text-lg font-extrabold uppercase">{title}</h3>
        <p className="mt-2 text-sm text-white/60">Needs both followers and following in your export.</p>
      </>
    );
  }
  const list = items.filter((u) => !q || u.toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-grotesk text-lg font-extrabold uppercase">
          {title} ({n(items.length)})
        </h3>
      </div>
      {hide ? (
        <p className="mt-2 text-sm text-white/60">Usernames are hidden. Turn off “hide usernames” on the Share page to see the list.</p>
      ) : (
        <>
          <div className="mt-2">
            <SearchBox value={q} onChange={setQ} label="Search usernames" />
          </div>
          <ul className="mt-3 max-h-72 overflow-auto text-sm">
            {list.slice(0, limit).map((u) => (
              <li key={u} className="flex items-center gap-2 border-b border-white/5 py-1.5">
                <LazyAvatar who={creatorRef(u)} size={24} hidden={hidePhotos} />@{u}
              </li>
            ))}
          </ul>
          {list.length > limit && (
            <button type="button" onClick={() => setLimit(limit + 100)} className="mt-2 text-sm font-bold underline underline-offset-4">
              Show more
            </button>
          )}
        </>
      )}
    </div>
  );
}

function TopWords({ words }: { words: { name: string; count: number }[] }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-grotesk text-lg font-extrabold uppercase">Most-used words</h3>
        {words.length > 0 && (
          <button type="button" onClick={() => setShow(!show)} className="text-sm font-bold underline underline-offset-4" aria-expanded={show}>
            {show ? "Hide" : "Show"}
          </button>
        )}
      </div>
      {words.length === 0 ? (
        <p className="mt-2 text-sm text-white/60">Not available.</p>
      ) : show ? (
        <div className="mt-3">
          <RankBars items={words.slice(0, 10)} />
        </div>
      ) : (
        <p className="mt-2 text-sm text-white/60">Hidden by default, because it comes from your message text. Only shown here on your device and never put on share cards.</p>
      )}
    </div>
  );
}

function Definitions({ stats }: { stats: Stats }) {
  const groups: [string, Record<string, Metric<unknown>>][] = [
    ["Activity", stats.activity as unknown as Record<string, Metric<unknown>>],
    ["Likes & creators", stats.likes as unknown as Record<string, Metric<unknown>>],
    ["Reels & videos", stats.reels as unknown as Record<string, Metric<unknown>>],
    ["Messages", stats.messages as unknown as Record<string, Metric<unknown>>],
    ["Social", stats.social as unknown as Record<string, Metric<unknown>>],
    ["Content", stats.content as unknown as Record<string, Metric<unknown>>],
  ];
  const label = (k: string) => k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
  return (
    <div>
      <h3 className="font-grotesk text-lg font-extrabold uppercase">Metric definitions</h3>
      <p className="mt-1 text-sm text-white/60">Every metric, how it&apos;s calculated, and where it comes from.</p>
      <div className="mt-3 flex flex-col gap-2">
        {groups.map(([g, obj]) => (
          <details key={g} className="rounded-xl bg-white/5 p-3">
            <summary className="cursor-pointer font-grotesk font-extrabold uppercase">{g}</summary>
            <dl className="mt-2 divide-y divide-white/10 text-sm">
              {Object.entries(obj)
                .filter(([, m]) => m && typeof m === "object" && "status" in m && "method" in m)
                .map(([k, m]) => (
                  <div key={k} className="grid gap-1 py-2 md:grid-cols-[180px_110px_1fr]">
                    <dt className="font-semibold">{label(k)}</dt>
                    <dd>
                      <StatusPill status={m.status} />
                    </dd>
                    <dd className="text-white/75">
                      {m.method} <span className="text-white/45">· {m.source}</span>
                      {m.note && <span className="block text-tang">{m.note}</span>}
                    </dd>
                  </div>
                ))}
            </dl>
          </details>
        ))}
      </div>
    </div>
  );
}
