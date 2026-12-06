/**
 * Friendship Wrapped: statistics for a single one-to-one conversation.
 * No message text leaves this module — only counts and emoji.
 */
import type { Conversation, DateRange, NormalizedArchive } from "./types";
import { DAY_MS, dayKey, longestStreak, type Streak } from "./analytics/dates";

export interface FriendSummary {
  id: string;
  name: string;
  total: number;
}

export interface FriendshipStats {
  id: string;
  friend: string;
  owner: string;
  total: number;
  sentByOwner: number;
  sentByFriend: number;
  firstRecorded: number | null;
  busiestDay: { date: string; count: number } | null;
  streak: Streak | null;
  topEmoji: { emoji: string; count: number } | null;
  reelsShared: number;
  reelsFromOwner: number;
  reelsFromFriend: number;
  photos: number;
  voice: number;
  mostActiveMonth: number | null;
  monthly: number[];
  replyOwnerMin: number | null;
  replyFriendMin: number | null;
  activeDays: number;
}

export function listFriends(a: NormalizedArchive, owner: string | null, range: DateRange): FriendSummary[] {
  if (!owner) return [];
  return a.conversations
    .filter((c) => !c.isGroup && c.participants.includes(owner) && c.participants.length === 2)
    .map((c) => ({
      id: c.id,
      name: c.participants.find((p) => p !== owner) ?? c.title,
      total: c.messages.filter((m) => m.ts >= range.start && m.ts < range.end).length,
    }))
    .filter((f) => f.total > 0)
    .sort((x, y) => y.total - x.total);
}

function median(arr: number[]): number | null {
  if (arr.length < 10) return null;
  const s = [...arr].sort((a, b) => a - b);
  return Math.round(s[Math.floor(s.length / 2)]);
}

export function friendshipStats(c: Conversation, owner: string, range: DateRange): FriendshipStats {
  const friend = c.participants.find((p) => p !== owner) ?? c.title;
  const msgs = c.messages.filter((m) => m.ts >= range.start && m.ts < range.end);
  const days = new Map<string, number>();
  const emojis = new Map<string, number>();
  const monthly = new Array(12).fill(0);
  let sentByOwner = 0, reelsFromOwner = 0, reelsFromFriend = 0, photos = 0, voice = 0;
  const ownerReplies: number[] = [];
  const friendReplies: number[] = [];
  let prev: (typeof msgs)[number] | null = null;
  for (const m of msgs) {
    const k = dayKey(m.ts);
    days.set(k, (days.get(k) ?? 0) + 1);
    monthly[new Date(m.ts).getMonth()]++;
    const mine = m.sender === owner;
    if (mine) sentByOwner++;
    for (const e of m.emojis) emojis.set(e, (emojis.get(e) ?? 0) + 1);
    for (const r of m.reactions) emojis.set(r.emoji, (emojis.get(r.emoji) ?? 0) + 1);
    if (m.isReelShare) {
      if (mine) reelsFromOwner++;
      else reelsFromFriend++;
    }
    photos += m.photos;
    voice += m.audio;
    if (prev && prev.sender !== m.sender) {
      const d = (m.ts - prev.ts) / 60_000;
      if (d > 0 && d < DAY_MS / 60_000) (mine ? ownerReplies : friendReplies).push(d);
    }
    prev = m;
  }
  let busiest: { date: string; count: number } | null = null;
  for (const [date, count] of days) if (!busiest || count > busiest.count) busiest = { date, count };
  let top: { emoji: string; count: number } | null = null;
  for (const [emoji, count] of emojis) if (!top || count > top.count) top = { emoji, count };
  const mostActiveMonth = msgs.length ? monthly.indexOf(Math.max(...monthly)) : null;
  return {
    id: c.id,
    friend,
    owner,
    total: msgs.length,
    sentByOwner,
    sentByFriend: msgs.length - sentByOwner,
    firstRecorded: c.messages[0]?.ts ?? null,
    busiestDay: busiest,
    streak: longestStreak(days.keys()),
    topEmoji: top,
    reelsShared: reelsFromOwner + reelsFromFriend,
    reelsFromOwner,
    reelsFromFriend,
    photos,
    voice,
    mostActiveMonth,
    monthly,
    replyOwnerMin: median(ownerReplies),
    replyFriendMin: median(friendReplies),
    activeDays: days.size,
  };
}
