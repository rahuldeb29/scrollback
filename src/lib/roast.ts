/**
 * Rule-based roast generator. Every joke declares the metric it needs; jokes
 * whose metric is unavailable (or too small to be funny) are skipped. Jokes
 * target habits, never identity, appearance or private message content.
 */
import type { Stats } from "./analytics";
import { MONTHS_LONG, formatHour } from "./analytics/dates";

export type RoastTone = "wholesome" | "funny" | "savage";

export interface Roast {
  id: string;
  tone: RoastTone;
  stat: string;
  label: string;
  line: string;
}

const n = (x: number) => Math.round(x).toLocaleString("en-US");

type Rule = {
  id: string;
  label: string;
  get: (s: Stats) => number | null;
  min: number;
  stat: (v: number, s: Stats) => string;
  lines: Record<RoastTone, (v: number, s: Stats) => string>;
};

const RULES: Rule[] = [
  {
    id: "saved",
    label: "Posts saved",
    get: (s) => s.content.saved.value,
    min: 25,
    stat: (v) => n(v),
    lines: {
      wholesome: (v) => `You saved ${n(v)} posts. That's a whole library of future inspiration — we believe in future you.`,
      funny: (v) => `You saved ${n(v)} posts. We both know you're never opening them again.`,
      savage: (v) => `${n(v)} saved posts. That's not a collection, it's a storage unit you pay for with your attention.`,
    },
  },
  {
    id: "peak",
    label: "Peak hour",
    get: (s) => {
      const h = s.activity.peakHour.value;
      return h !== null && (h <= 4 || h >= 23) ? h : null;
    },
    min: 0,
    stat: (v) => formatHour(v),
    lines: {
      wholesome: (v) => `Your peak hour was ${formatHour(v)}. A true night owl — the quiet hours are yours.`,
      funny: (v) => `Your peak activity hour was ${formatHour(v)}. Your sleep schedule has officially left the chat.`,
      savage: (v) => `${formatHour(v)} peak hour. Your circadian rhythm filed a missing-person report.`,
    },
  },
  {
    id: "words",
    label: "Words typed",
    get: (s) => s.messages.words.value,
    min: 20000,
    stat: (v) => n(v),
    lines: {
      wholesome: (v) => `${n(v)} words typed — about ${Math.max(1, Math.round(v / 90000))} novel${v >= 135000 ? "s" : ""} of keeping in touch.`,
      funny: (v) => `You typed ${n(v)} words. That's an entire novel. Unfortunately, most of it was probably "lol".`,
      savage: (v) => `${n(v)} words in DMs and not one of them was a cover letter.`,
    },
  },
  {
    id: "likes",
    label: "Likes",
    get: (s) => s.likes.total.value,
    min: 500,
    stat: (v) => n(v),
    lines: {
      wholesome: (v) => `${n(v)} likes handed out. Creators everywhere felt seen.`,
      funny: (v) => `${n(v)} likes. Your thumb deserves paid time off.`,
      savage: (v) => `${n(v)} likes. At this point you're not liking posts, you're running a charity.`,
    },
  },
  {
    id: "reels",
    label: "Reels shared",
    get: (s) => s.reels.reelsShared.value,
    min: 50,
    stat: (v) => n(v),
    lines: {
      wholesome: (v, s) => `You shared ${n(v)} reels${s.reels.topReelRecipient.value ? `, mostly with ${s.reels.topReelRecipient.value.name}` : ""}. Love language: forwarding.`,
      funny: (v) => `${n(v)} reels sent. Your friends don't need the Explore page — they have you.`,
      savage: (v) => `${n(v)} reels shared. Some of them were definitely watched. Probably.`,
    },
  },
  {
    id: "views",
    label: "Projected videos / year",
    get: (s) => s.reels.projectedAnnualViews.value,
    min: 5000,
    stat: (v) => n(v),
    lines: {
      wholesome: (v) => `At your pace that's ~${n(v)} videos a year. Curious mind, endless feed.`,
      funny: (v, s) => `~${n(v)} videos a year at this pace. Your thumb could travel ${s.reels.thumbKm.value ?? "?"} km. Marathon training, but horizontal.`,
      savage: (v) => `~${n(v)} videos a year projected. "Just one more" is doing a lot of heavy lifting.`,
    },
  },
  {
    id: "night",
    label: "After midnight",
    get: (s) => s.activity.lateNightPct.value,
    min: 12,
    stat: (v) => `${v}%`,
    lines: {
      wholesome: (v) => `${v}% of your activity happened after midnight. The moon is your co-pilot.`,
      funny: (v) => `${v}% of your activity was between midnight and 5 AM. Apparently, sleep was optional.`,
      savage: (v) => `${v}% after midnight. Nothing good happens at 3 AM, and yet, there you were.`,
    },
  },
  {
    id: "emoji",
    label: "Emoji of the year",
    get: (s) => s.messages.topEmojis.value?.[0]?.count ?? null,
    min: 50,
    stat: (_, s) => s.messages.topEmojis.value?.[0]?.name ?? "",
    lines: {
      wholesome: (v, s) => `You used ${s.messages.topEmojis.value?.[0]?.name} ${n(v)} times. Feelings: expressed.`,
      funny: (v, s) => `${n(v)} × ${s.messages.topEmojis.value?.[0]?.name}. A very expressive year. Possibly a cry for help.`,
      savage: (v, s) => `${s.messages.topEmojis.value?.[0]?.name} × ${n(v)}. Words exist, you know.`,
    },
  },
  {
    id: "notback",
    label: "Don't follow you back",
    get: (s) => s.social.notFollowingBack.value?.length ?? null,
    min: 20,
    stat: (v) => n(v),
    lines: {
      wholesome: (v) => `You follow ${n(v)} accounts that don't follow back. Generous with your attention — love that.`,
      funny: (v) => `${n(v)} accounts you follow don't follow you back. It's giving one-sided group project.`,
      savage: (v) => `${n(v)} accounts don't follow you back. They know who you are. They chose violence.`,
    },
  },
  {
    id: "month",
    label: "Most active month",
    get: (s) => s.activity.mostActiveMonth.value,
    min: 0,
    stat: (v) => MONTHS_LONG[v],
    lines: {
      wholesome: (v) => `${MONTHS_LONG[v]} was your big month. Main-season energy.`,
      funny: (v) => `${MONTHS_LONG[v]} was your most active month. Whatever happened then, the algorithm remembers.`,
      savage: (v) => `${MONTHS_LONG[v]}: your most active month. Touch grass was trending and you missed it.`,
    },
  },
  {
    id: "streak",
    label: "Longest streak",
    get: (s) => s.activity.longestStreak.value?.days ?? null,
    min: 30,
    stat: (v) => `${v} days`,
    lines: {
      wholesome: (v) => `${v} days in a row. Consistency icon behaviour.`,
      funny: (v) => `A ${v}-day streak. Your gym membership could never.`,
      savage: (v) => `${v} straight days. Instagram should be paying you rent.`,
    },
  },
];

export function generateRoasts(s: Stats, tone: RoastTone): Roast[] {
  const out: Roast[] = [];
  for (const r of RULES) {
    const v = r.get(s);
    if (v === null || v < r.min) continue;
    out.push({ id: r.id, tone, label: r.label, stat: r.stat(v, s), line: r.lines[tone](v, s) });
  }
  return out;
}
