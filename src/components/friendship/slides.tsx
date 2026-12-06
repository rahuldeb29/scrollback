"use client";
/**
 * Friendship Wrapped slides (1080×1920). Only counts, dates and emoji are
 * shown — never message text. No relationship type is ever inferred.
 */
import type { ReactNode } from "react";
import type { FriendshipStats } from "@/lib/friendship";
import type { StoryData } from "@/lib/story";
import { MONTHS, MONTHS_LONG, formatDayKey } from "@/lib/analytics/dates";
import { C, Checker, Flower, PixelHeart, ReelCards, Ribbon, Scribble, Sparkle, Starburst, Waves } from "../graphics/art";
import { Counter, Float, Pop, Rise, RevealLines, Spin, fmt } from "../story/primitives";
import { Shell } from "../story/slides";
import { personRef, selfRef } from "@/lib/avatars/service";
import { Portrait } from "../graphics/portrait";

export type FriendSlideId = "f-intro" | "f-total" | "f-split" | "f-busiest" | "f-streak" | "f-emoji" | "f-reels" | "f-media" | "f-reply" | "f-month" | "f-recap" | "outro";

export interface FriendNames {
  you: string;
  friend: string;
}

export const FRIEND_TITLES: Record<FriendSlideId, string> = {
  "f-intro": "Friendship Wrapped",
  "f-total": "Messages together",
  "f-split": "Who texts more",
  "f-busiest": "Busiest day",
  "f-streak": "Longest streak",
  "f-emoji": "Your emoji",
  "f-reels": "Reels exchanged",
  "f-media": "Photos and voice notes",
  "f-reply": "Reply speed",
  "f-month": "Your month",
  "f-recap": "Friendship recap",
  outro: "The end",
};

export const FRIEND_BG: Record<FriendSlideId, string> = {
  "f-intro": C.pink,
  "f-total": C.cream,
  "f-split": C.tang,
  "f-busiest": C.violet,
  "f-streak": C.cream,
  "f-emoji": C.pink,
  "f-reels": C.tang,
  "f-media": C.lav,
  "f-reply": C.violet,
  "f-month": C.cream,
  "f-recap": C.pink,
  outro: C.violet,
};

/** Builds a 6–10 slide sequence (plus outro) from what the conversation actually contains. */
export function friendSlideIds(f: FriendshipStats): FriendSlideId[] {
  const out: FriendSlideId[] = ["f-intro", "f-total"];
  if (f.total >= 20) out.push("f-split");
  if (f.busiestDay) out.push("f-busiest");
  if (f.streak && f.streak.days >= 2) out.push("f-streak");
  if (f.topEmoji && f.topEmoji.count >= 3) out.push("f-emoji");
  if (f.reelsShared > 0) out.push("f-reels");
  if (f.photos + f.voice > 0) out.push("f-media");
  if (f.replyOwnerMin !== null && f.replyFriendMin !== null) out.push("f-reply");
  if (f.mostActiveMonth !== null && f.total >= 30) out.push("f-month");
  // Keep the core between 6 and 10 slides.
  const core = out.slice(0, 9);
  core.push("f-recap");
  return [...core, "outro"];
}

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

function minutes(m: number): string {
  if (m < 1) return "< 1 min";
  if (m < 60) return `${Math.round(m)} min`;
  const h = m / 60;
  return `${Math.round(h * 10) / 10} hr`;
}

/** You and your friend as a layered sticker pair: real photos when available, generated art otherwise. */
export function Duo({ f, d, size = 300 }: { f: FriendshipStats; d: StoryData; size?: number }) {
  const hide = d.prefs.hidePhotos || d.prefs.hideUsernames;
  return (
    <div className="flex items-center justify-center">
      <div className="relative z-10 -rotate-6">
        <Portrait who={selfRef(d.name, d.ownerUsername ?? null)} size={size} frame="sticker" hidden={d.prefs.hidePhotos} />
      </div>
      <div className="relative rotate-6" style={{ marginLeft: -size * 0.18 }}>
        <Portrait who={personRef(f.friend)} size={size} frame="sticker" hidden={hide} rank={1} />
      </div>
    </div>
  );
}

type P = { f: FriendshipStats; names: FriendNames; d: StoryData; actions?: ReactNode };

function Intro({ f, names, d }: P) {
  return (
    <Shell bg={C.pink} d={d}>
      <Ribbon className="absolute -left-[260px] top-[120px] w-[1000px] rotate-[8deg]" variant={1} />
      <Flower className="absolute -right-[150px] top-[1420px] w-[360px]" colors={[C.acid, C.violet, C.cream]} />
      <Rise className="absolute left-[80px] top-[150px] font-grotesk text-[48px] font-extrabold uppercase">Scrollback presents</Rise>
      <RevealLines className="absolute left-[70px] top-[260px]" lineClassName="poster text-[210px] text-ink" lines={["Friendship", "Wrapped"]} />
      <Pop delay={0.6} className="absolute inset-x-0 top-[860px]">
        <Duo f={f} d={d} size={330} />
      </Pop>
      <Rise delay={0.9} className="absolute inset-x-[80px] top-[1280px] text-center">
        <div className="grotesk text-[72px] leading-[1]">
          {names.you} <span className="text-white">×</span> {names.friend}
        </div>
        <div className="mt-[24px] font-sans text-[38px] font-medium">Your {d.year}, one chat at a time.</div>
      </Rise>
      <div className="sr-only">{f.total} messages</div>
    </Shell>
  );
}

function Total({ f, names, d }: P) {
  return (
    <Shell bg={C.cream} d={d} label="This year you two sent">
      <Starburst className="absolute -right-[180px] top-[360px] h-[620px] w-[620px]" points={18} inner={0.72} fill={C.pink} />
      <Waves className="absolute -left-[120px] bottom-[120px] h-[360px] w-[900px] opacity-80" />
      <Rise delay={0.2} className="absolute left-[70px] top-[420px]">
        <Counter value={f.total} className="poster block text-[300px] leading-[0.85] text-violet" />
        <div className="grotesk mt-[10px] text-[110px]">messages</div>
      </Rise>
      <Rise delay={0.6} className="absolute inset-x-[80px] top-[1000px] font-sans text-[42px] font-medium leading-snug">
        Across <b>{fmt(f.activeDays)}</b> different days. That&apos;s about <b>{fmt(f.total / Math.max(1, f.activeDays))}</b> per day you talked.
        <div className="mt-[24px] text-[30px] opacity-70">Between {names.you} and {names.friend}, as recorded in your export.</div>
      </Rise>
    </Shell>
  );
}

function Split({ f, names, d }: P) {
  const youPct = pct(f.sentByOwner, f.total);
  const lead = youPct === 50 ? "Perfectly balanced." : youPct > 50 ? `${names.you} carries the chat.` : `${names.friend} carries the chat.`;
  return (
    <Shell bg={C.tang} d={d} label="Who texts more?">
      <Checker className="absolute -right-[220px] -top-[160px] h-[560px] w-[560px] rotate-12" a={C.ink} b={C.tang} cols={6} rows={6} />
      <div className="absolute inset-x-[80px] top-[340px] flex flex-col gap-[60px]">
        {[
          { n: names.you, v: f.sentByOwner, p: youPct, c: C.acid },
          { n: names.friend, v: f.sentByFriend, p: 100 - youPct, c: C.lav },
        ].map((r, i) => (
          <Rise key={i} delay={0.15 + i * 0.2}>
            <div className="mb-[14px] flex items-end justify-between font-grotesk font-extrabold">
              <span className="truncate text-[56px]">{r.n}</span>
              <span className="text-[90px]">{r.p}%</span>
            </div>
            <div className="h-[110px] overflow-hidden rounded-full border-[6px] border-ink bg-white/40">
              <div className="h-full rounded-full border-r-[6px] border-ink" style={{ width: `${Math.max(4, r.p)}%`, background: r.c }} />
            </div>
            <div className="mt-[10px] font-sans text-[34px] font-medium">{fmt(r.v)} messages</div>
          </Rise>
        ))}
      </div>
      <Pop delay={0.7} rotate={-4} className="absolute inset-x-[80px] top-[1180px]">
        <div className="w-fit rounded-[24px] border-[6px] border-ink bg-cream px-[40px] py-[20px] font-grotesk text-[60px] font-extrabold shadow-[10px_10px_0_#141019]">{lead}</div>
      </Pop>
    </Shell>
  );
}

function Busiest({ f, d }: P) {
  const b = f.busiestDay!;
  return (
    <Shell bg={C.violet} fg="#fff" d={d} label="Your busiest day">
      <Ribbon className="absolute -right-[300px] top-[900px] w-[1000px] -rotate-12" variant={2} />
      <Pop delay={0.2} rotate={-4} className="absolute inset-x-[80px] top-[360px]">
        <div className="w-fit rounded-[36px] border-[6px] border-ink bg-acid px-[50px] py-[30px] text-ink shadow-[14px_14px_0_#141019]">
          <div className="poster text-[200px] leading-[0.9]">{formatDayKey(b.date, { month: "short", day: "numeric" })}</div>
          <div className="font-grotesk text-[50px] font-extrabold uppercase">{formatDayKey(b.date, { weekday: "long" })}</div>
        </div>
      </Pop>
      <Rise delay={0.5} className="absolute left-[80px] top-[900px]">
        <Counter value={b.count} className="poster block text-[240px] leading-[0.85] text-pink" />
        <div className="grotesk text-[80px]">messages in one day</div>
        <div className="mt-[24px] max-w-[700px] font-sans text-[38px] font-medium opacity-90">Whatever happened that day, you clearly had to talk about it.</div>
      </Rise>
    </Shell>
  );
}

function StreakSlide({ f, d }: P) {
  const s = f.streak!;
  return (
    <Shell bg={C.cream} d={d} label="Longest streak">
      <Spin className="absolute -right-[120px] top-[260px] h-[560px] w-[560px]" dur={30}>
        <Starburst className="h-full w-full" points={24} inner={0.8} fill={C.tang} />
      </Spin>
      <Rise delay={0.2} className="absolute left-[70px] top-[400px]">
        <Counter value={s.days} className="poster block text-[380px] leading-[0.8] text-pink" />
        <div className="grotesk text-[120px] leading-[0.9]">days in a row</div>
      </Rise>
      <Rise delay={0.5} className="absolute inset-x-[80px] top-[1100px] font-sans text-[40px] font-medium">
        From {formatDayKey(s.start, { month: "long", day: "numeric" })} to {formatDayKey(s.end, { month: "long", day: "numeric" })}, not a single day without a message.
      </Rise>
      <Scribble className="absolute bottom-[200px] left-[60px] w-[500px]" stroke={C.violet} />
    </Shell>
  );
}

function Emoji({ f, d }: P) {
  const e = f.topEmoji!;
  return (
    <Shell bg={C.pink} d={d} label="Your shared emoji">
      <Spin className="absolute left-1/2 top-[330px] h-[720px] w-[720px] -translate-x-1/2" dur={28}>
        <Starburst className="h-full w-full" points={16} inner={0.72} fill={C.acid} />
      </Spin>
      <Pop delay={0.2} className="absolute left-1/2 top-[470px] -translate-x-1/2 text-[400px] leading-none" style={{ fontFamily: "'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif" }}>
        {e.emoji}
      </Pop>
      <Rise delay={0.5} className="absolute inset-x-[80px] top-[1150px] text-center">
        <div className="grotesk text-[80px]">
          used <Counter value={e.count} className="text-white" /> times
        </div>
        <div className="mt-[16px] font-sans text-[36px] font-medium">Counting messages and reactions from both of you.</div>
      </Rise>
    </Shell>
  );
}

function Reels({ f, names, d }: P) {
  return (
    <Shell bg={C.tang} d={d} label="The reel exchange">
      <Float className="absolute right-[60px] top-[250px] w-[460px]">
        <ReelCards className="w-full" />
      </Float>
      <Rise delay={0.2} className="absolute left-[70px] top-[700px]">
        <Counter value={f.reelsShared} className="poster block text-[300px] leading-[0.85]" />
        <div className="grotesk text-[90px]">reels shared</div>
      </Rise>
      <Rise delay={0.5} className="absolute inset-x-[80px] top-[1200px] grid grid-cols-2 gap-[30px]">
        {[
          [names.you, f.reelsFromOwner, C.acid],
          [names.friend, f.reelsFromFriend, C.cream],
        ].map(([n, v, c]) => (
          <div key={String(n)} className="rounded-[28px] border-[6px] border-ink p-[30px] shadow-[8px_8px_0_#141019]" style={{ background: c as string }}>
            <div className="truncate font-grotesk text-[38px] font-extrabold">{n}</div>
            <div className="poster text-[120px] leading-[0.9]">{fmt(v as number)}</div>
            <div className="font-sans text-[28px] font-medium">sent</div>
          </div>
        ))}
      </Rise>
    </Shell>
  );
}

function Media({ f, d }: P) {
  return (
    <Shell bg={C.lav} d={d} label="Show, don't tell">
      <PixelHeart className="absolute -right-[40px] top-[220px] w-[360px] rotate-12" />
      <div className="absolute inset-x-[80px] top-[420px] flex flex-col gap-[50px]">
        <Pop delay={0.2} rotate={-3}>
          <div className="rounded-[36px] border-[6px] border-ink bg-acid p-[44px] shadow-[12px_12px_0_#141019]">
            <Counter value={f.photos} className="poster block text-[220px] leading-[0.85]" />
            <div className="grotesk text-[70px]">photos & videos</div>
          </div>
        </Pop>
        <Pop delay={0.45} rotate={3}>
          <div className="rounded-[36px] border-[6px] border-ink bg-pink p-[44px] shadow-[12px_12px_0_#141019]">
            <Counter value={f.voice} className="poster block text-[220px] leading-[0.85]" />
            <div className="grotesk text-[70px]">voice notes</div>
          </div>
        </Pop>
      </div>
    </Shell>
  );
}

function Reply({ f, names, d }: P) {
  const you = f.replyOwnerMin!;
  const fr = f.replyFriendMin!;
  const faster = you === fr ? null : you < fr ? names.you : names.friend;
  return (
    <Shell bg={C.violet} fg="#fff" d={d} label="Reply speed" footnote="Median time to reply within the same day. Gaps over 24 h are ignored.">
      <Sparkle fill={C.acid} className="absolute right-[120px] top-[300px] w-[140px]" />
      <div className="absolute inset-x-[80px] top-[380px] flex flex-col gap-[50px]">
        {[
          [names.you, you, C.acid],
          [names.friend, fr, C.pink],
        ].map(([n, v, c], i) => (
          <Rise key={i} delay={0.15 + i * 0.2} className="flex items-center gap-[30px]">
            <div className="flex-1">
              <div className="truncate font-grotesk text-[48px] font-extrabold">{n}</div>
              <div className="poster text-[170px] leading-[0.9]" style={{ color: c as string }}>
                {minutes(v as number)}
              </div>
            </div>
          </Rise>
        ))}
      </div>
      <Pop delay={0.7} rotate={-4} className="absolute inset-x-[80px] top-[1150px]">
        <div className="w-fit rounded-[24px] border-[6px] border-ink bg-cream px-[40px] py-[20px] font-grotesk text-[58px] font-extrabold text-ink shadow-[10px_10px_0_#141019]">
          {faster ? `${faster} replies faster.` : "Exactly as fast as each other."}
        </div>
      </Pop>
    </Shell>
  );
}

function Month({ f, d }: P) {
  const max = Math.max(1, ...f.monthly);
  const m = f.mostActiveMonth!;
  return (
    <Shell bg={C.cream} d={d} label="Your loudest month">
      <Rise delay={0.15} className="absolute left-[70px] top-[280px]">
        <div className="poster text-[200px] leading-[0.9] text-violet">{MONTHS_LONG[m]}</div>
        <div className="font-sans text-[40px] font-medium">{fmt(f.monthly[m])} messages that month.</div>
      </Rise>
      <div className="absolute inset-x-[80px] bottom-[220px] flex h-[760px] items-end gap-[14px]">
        {f.monthly.map((v, i) => (
          <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-[12px]">
            <Rise delay={0.3 + i * 0.04} y={40} className="w-full" style={{ height: `${Math.max(2, (v / max) * 100)}%` }}>
              <div className="h-full w-full rounded-t-[16px] border-[5px] border-ink" style={{ background: i === m ? C.pink : C.lav }} />
            </Rise>
            <span className="font-grotesk text-[26px] font-extrabold">{MONTHS[i][0]}</span>
          </div>
        ))}
      </div>
    </Shell>
  );
}

export function friendRecapRows(f: FriendshipStats, names: FriendNames): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [{ label: "Messages", value: fmt(f.total) }];
  if (f.total >= 20) rows.push({ label: "Split", value: `${pct(f.sentByOwner, f.total)}% / ${100 - pct(f.sentByOwner, f.total)}%` });
  if (f.busiestDay) rows.push({ label: "Busiest day", value: `${formatDayKey(f.busiestDay.date)} · ${fmt(f.busiestDay.count)}` });
  if (f.streak && f.streak.days >= 2) rows.push({ label: "Longest streak", value: `${f.streak.days} days` });
  if (f.topEmoji) rows.push({ label: "Top emoji", value: f.topEmoji.emoji });
  if (f.reelsShared) rows.push({ label: "Reels shared", value: fmt(f.reelsShared) });
  if (f.mostActiveMonth !== null) rows.push({ label: "Loudest month", value: MONTHS_LONG[f.mostActiveMonth] });
  if (f.replyOwnerMin !== null && f.replyFriendMin !== null) rows.push({ label: "Faster replier", value: f.replyOwnerMin <= f.replyFriendMin ? names.you : names.friend });
  return rows.slice(0, 7);
}

function Recap({ f, names, d }: P) {
  const rows = friendRecapRows(f, names);
  return (
    <Shell bg={C.pink} d={d}>
      <Checker className="absolute -left-[200px] -top-[200px] h-[520px] w-[520px] -rotate-12" a={C.ink} b={C.pink} cols={6} rows={6} />
      <Rise className="absolute inset-x-[80px] top-[300px] text-center">
        <Duo f={f} d={d} size={200} />
        <div className="grotesk mt-[30px] text-[80px] leading-[0.95]">
          {names.you} × {names.friend}
        </div>
        <div className="font-grotesk text-[40px] font-bold uppercase">Friendship Wrapped {d.year}</div>
      </Rise>
      <div className="absolute inset-x-[80px] top-[820px] rounded-[40px] border-[6px] border-ink bg-cream px-[50px] py-[24px] shadow-[14px_14px_0_#141019]">
        {rows.map((r, i) => (
          <Rise key={r.label} delay={0.2 + i * 0.07} y={20} className="flex items-center justify-between gap-6 border-b-[3px] border-ink/15 py-[22px] last:border-0">
            <span className="font-sans text-[38px] font-medium">{r.label}</span>
            <span className="max-w-[520px] truncate font-grotesk text-[50px] font-extrabold" style={r.label === "Top emoji" ? { fontFamily: "'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif" } : undefined}>
              {r.value}
            </span>
          </Rise>
        ))}
      </div>
    </Shell>
  );
}

function Outro({ d, actions }: P) {
  return (
    <Shell bg={C.violet} fg="#fff" d={d}>
      <Flower className="absolute -right-[180px] -top-[180px] w-[620px] animate-spin-slow" colors={[C.pink, C.acid, C.tang]} />
      <RevealLines className="absolute left-[80px] top-[300px]" lineClassName="poster text-[200px] text-acid" lines={["Send this", "to them."]} />
      <div className="absolute inset-x-[80px] bottom-[180px]">{actions}</div>
    </Shell>
  );
}

const COMPONENTS: Record<FriendSlideId, (p: P) => ReactNode> = {
  "f-intro": Intro,
  "f-total": Total,
  "f-split": Split,
  "f-busiest": Busiest,
  "f-streak": StreakSlide,
  "f-emoji": Emoji,
  "f-reels": Reels,
  "f-media": Media,
  "f-reply": Reply,
  "f-month": Month,
  "f-recap": Recap,
  outro: Outro,
};

export function FriendSlide({ id, ...p }: P & { id: FriendSlideId }) {
  const Comp = COMPONENTS[id];
  return <Comp {...p} />;
}
