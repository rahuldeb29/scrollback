import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { computeStats, availableYears, defaultYear } from "@/lib/analytics";
import { longestStreak, dayKey } from "@/lib/analytics/dates";
import { emptyArchive, processFiles } from "@/lib/parser/pipeline";
import { classify, scoreDimensions } from "@/lib/personality";
import { generateRoasts } from "@/lib/roast";
import { friendshipStats, listFriends } from "@/lib/friendship";
import { generateDemoFiles } from "@/lib/demo/fixture";
import type { MessageRecord, NormalizedArchive } from "@/lib/types";

const NOW = Date.UTC(2026, 11, 5);
const T = (m: number, d: number, h = 12) => Date.UTC(2026, m, d, h);

function msg(ts: number, sender: string, extra: Partial<MessageRecord> = {}): MessageRecord {
  return { ts, sender, wordCount: 2, tokens: ["hello"], emojis: [], photos: 0, videos: 0, audio: 0, isShare: false, isReelShare: false, shareOwner: null, reactions: [], isCall: false, callSeconds: null, ...extra };
}

function base(): NormalizedArchive {
  const a = emptyArchive("upload");
  a.owner = { username: "me", name: "Me", messageName: "Me", candidates: [], ambiguous: false };
  return a;
}

describe("dates", () => {
  it("computes the longest streak across month boundaries", () => {
    expect(longestStreak(["2026-01-30", "2026-01-31", "2026-02-01", "2026-02-03"])).toEqual({ days: 3, start: "2026-01-30", end: "2026-02-01" });
    expect(longestStreak([])).toBeNull();
  });
});

describe("computeStats", () => {
  it("treats missing categories as unavailable, not zero", () => {
    const s = computeStats(base(), { year: 2026, now: NOW });
    expect(s.likes.total.status).toBe("unavailable");
    expect(s.likes.total.value).toBeNull();
    expect(s.messages.sent.status).toBe("unavailable");
    expect(s.reels.projectedAnnualViews.status).toBe("unavailable");
    expect(s.screen.status).toBe("unavailable");
  });

  it("reports a recorded zero when the category exists but is empty for the year", () => {
    const a = base();
    a.present.likes = true;
    a.likes.push({ ts: Date.UTC(2025, 5, 1), creator: "x", kind: "post" });
    const s = computeStats(a, { year: 2026, now: NOW });
    expect(s.likes.postLikes.value).toBe(0);
    expect(s.likes.postLikes.status).toBe("recorded");
  });

  it("filters by year and ranks creators", () => {
    const a = base();
    a.present.likes = true;
    for (let i = 0; i < 5; i++) a.likes.push({ ts: T(0, 1 + i), creator: "alpha", kind: "post" });
    for (let i = 0; i < 3; i++) a.likes.push({ ts: T(1, 1 + i), creator: "beta", kind: "post" });
    a.likes.push({ ts: Date.UTC(2025, 0, 1), creator: "beta", kind: "post" }); // other year
    const s = computeStats(a, { year: 2026, now: NOW });
    expect(s.likes.total.value).toBe(8);
    expect(s.likes.topCreators.value).toEqual([{ name: "alpha", count: 5 }, { name: "beta", count: 3 }]);
    expect(s.likes.uniqueCreators.value).toBe(2);
    expect(s.activity.activeDays.value).toBe(8);
    expect(s.activity.longestStreak.value?.days).toBe(5);
    expect(s.activity.mostActiveMonth.value).toBe(0);
    expect(availableYears(a)).toEqual([2026]);
  });

  it("computes peak hour and late-night share in local time", () => {
    const a = base();
    a.present.saved = true;
    for (let i = 0; i < 6; i++) a.saved.push({ ts: T(2, 1 + i, 2), creator: null });
    for (let i = 0; i < 4; i++) a.saved.push({ ts: T(2, 1 + i, 15), creator: null });
    const s = computeStats(a, { year: 2026, now: NOW });
    expect(s.activity.peakHour.value).toBe(2);
    expect(s.activity.lateNightPct.value).toBe(60);
  });

  it("projects reel views from limited coverage and labels it estimated", () => {
    const a = base();
    a.present.videos_watched = true;
    for (let d = 0; d < 14; d++) for (let i = 0; i < 150; i++) a.videosWatched.push({ ts: T(10, 17 + d, 0) + i * 1000, creator: "v", isReel: false });
    const s = computeStats(a, { year: 2026, now: NOW });
    expect(s.reels.videoViews.value).toBe(2100);
    expect(s.reels.videoViews.status).toBe("partial");
    expect(s.reels.coverageDays).toBe(14);
    expect(s.reels.projectedAnnualViews.value).toBe(54750);
    expect(s.reels.projectedAnnualViews.status).toBe("estimated");
    expect(s.reels.thumbKm.value).toBe(8.2);
    expect(s.reels.identifiableReelViews.status).toBe("unavailable");
  });

  it("does not project from too little data", () => {
    const a = base();
    a.present.videos_watched = true;
    for (let i = 0; i < 10; i++) a.videosWatched.push({ ts: T(10, 1) + i, creator: null, isReel: false });
    expect(computeStats(a, { year: 2026, now: NOW }).reels.projectedAnnualViews.status).toBe("unavailable");
  });

  it("computes screen time from user entry", () => {
    const daily = computeStats(base(), { year: 2026, now: Date.UTC(2027, 0, 5), screenTime: { kind: "daily", minutes: 95 } });
    expect(daily.screen.value?.minutes).toBe(95 * 365);
    expect(daily.screen.value?.days).toBeCloseTo(24.1, 1);
    expect(daily.screen.status).toBe("estimated");
    const total = computeStats(base(), { year: 2026, now: NOW, screenTime: { kind: "total", minutes: 1200 } });
    expect(total.screen.status).toBe("recorded");
    expect(total.screen.value?.movies).toBe(10);
  });

  it("separates sent/received, groups, reels shared and emoji using the owner identity", () => {
    const a = base();
    a.present.messages = true;
    a.conversations.push({
      id: "f",
      title: "Friend",
      participants: ["Friend", "Me"],
      isGroup: false,
      messages: [
        msg(T(0, 1, 10), "Friend"),
        msg(T(0, 1, 11), "Me", { emojis: ["😭", "😭"], isShare: true, isReelShare: true }),
        msg(T(0, 2, 11), "Me", { emojis: ["😂"], reactions: [{ emoji: "❤", actor: "Me" }] }),
        msg(T(0, 3, 11), "Friend", { isReelShare: true, isShare: true }),
      ],
    });
    a.conversations.push({ id: "g", title: "Group", participants: ["A", "B", "Me"], isGroup: true, messages: [msg(T(0, 5), "A"), msg(T(0, 5), "Me")] });
    const s = computeStats(a, { year: 2026, now: NOW });
    expect(s.messages.sent.value).toBe(3);
    expect(s.messages.received.value).toBe(3);
    expect(s.messages.topEmojis.value?.[0]).toEqual({ name: "😭", count: 2 });
    expect(s.messages.topPeople.value?.[0]).toEqual({ name: "Friend", count: 4 });
    expect(s.messages.topGroup.value).toEqual({ name: "Group", count: 2 });
    expect(s.reels.reelsShared.value).toBe(1);
    expect(s.reels.reelsReceived.value).toBe(1);
    expect(s.reels.topReelRecipient.value).toEqual({ name: "Friend", count: 1 });
    expect(s.messages.reactionsSent.value).toBe(1);
    expect(s.messages.longestStreak.value?.days).toBe(2);
  });

  it("locks owner-dependent metrics when the owner is unknown", () => {
    const a = base();
    a.owner = { username: null, name: null, messageName: null, candidates: ["A", "B"], ambiguous: true };
    a.present.messages = true;
    a.conversations.push({ id: "x", title: "A", participants: ["A", "B"], isGroup: false, messages: [msg(T(0, 1), "A")] });
    const s = computeStats(a, { year: 2026, now: NOW });
    expect(s.messages.sent.status).toBe("unavailable");
    expect(s.messages.sent.note).toMatch(/participant is you/);
    const fixed = computeStats(a, { year: 2026, now: NOW, ownerName: "B" });
    expect(fixed.messages.received.value).toBe(1);
  });

  it("computes follower set relations", () => {
    const a = base();
    a.present.followers = a.present.following = true;
    a.followers = ["a", "b", "c"].map((username) => ({ username, ts: null }));
    a.following = ["b", "c", "d"].map((username) => ({ username, ts: T(3, 1) }));
    const s = computeStats(a, { year: 2026, now: NOW });
    expect(s.social.mutuals.value).toBe(2);
    expect(s.social.notFollowingBack.value).toEqual(["d"]);
    expect(s.social.youDontFollowBack.value).toEqual(["a"]);
    expect(s.social.newFollowing.value).toBe(3);
  });
});

describe("personality", () => {
  it("refuses to classify with insufficient evidence", () => {
    const r = classify(computeStats(base(), { year: 2026, now: NOW }));
    expect(r.meme).toBeNull();
    expect(r.reason).toBeTruthy();
  });

  it("is deterministic and evidence-based", () => {
    const a = base();
    a.present.messages = true;
    const msgs: MessageRecord[] = [];
    for (let d = 0; d < 60; d++) for (let i = 0; i < 100; i++) msgs.push(msg(T(0, 1) + d * 86_400_000 + i * 1000, i % 2 ? "Me" : "Friend"));
    a.conversations.push({ id: "f", title: "Friend", participants: ["Friend", "Me"], isGroup: false, messages: msgs });
    const s = computeStats(a, { year: 2026, now: NOW });
    const r1 = classify(s);
    const r2 = classify(s);
    expect(r1).toEqual(r2);
    expect(scoreDimensions(s).find((d) => d.id === "yapper")).toBeTruthy();
    expect(["yapping-cat", "loyal-bestie"]).toContain(r1.meme?.profile.id);
    expect(r1.meme?.dimension.evidence).toHaveLength(3);
  });
});

describe("roast", () => {
  it("only uses jokes backed by available stats", () => {
    const a = base();
    a.present.saved = true;
    for (let i = 0; i < 40; i++) a.saved.push({ ts: T(4, 1, 2), creator: null });
    const s = computeStats(a, { year: 2026, now: NOW });
    const roasts = generateRoasts(s, "funny");
    expect(roasts.find((r) => r.id === "saved")?.line).toContain("40 posts");
    expect(roasts.find((r) => r.id === "words")).toBeUndefined();
    expect(generateRoasts(s, "wholesome").every((r) => r.tone === "wholesome")).toBe(true);
  });
});

describe("demo fixture runs through the real pipeline", () => {
  const files = generateDemoFiles();
  const bytes = zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])), { level: 1 });
  const archive = processFiles([{ name: "demo.zip", bytes }], "demo");
  const s = computeStats(archive, { year: defaultYear(archive, NOW), now: NOW, screenTime: { kind: "daily", minutes: 95 } });

  it("parses every category", () => {
    expect(archive.owner.messageName).toBe("Ava Demo");
    expect(archive.owner.username).toBe("demo.scroller");
    expect(archive.saved).toHaveLength(1208);
    expect(archive.followers).toHaveLength(1284);
    expect(archive.following).toHaveLength(783);
    expect(s.social.mutuals.value).toBe(612);
    expect(s.content.posts.value).toBe(142);
    expect(s.content.stories.value).toBe(876);
    expect(s.content.reels.value).toBe(39);
    expect(s.reels.projectedAnnualViews.value).toBe(54750);
    expect(s.messages.topEmojis.value?.[0].name).toBe("😭");
    expect(s.messages.topPeople.value?.[0].name).toBe("Sam Rivera");
    expect(s.activity.peakHour.value).toBe(2);
    expect(s.activity.mostActiveMonth.value).toBe(9);
  });

  it("produces a personality and a friendship", () => {
    const p = classify(s);
    expect(p.meme).not.toBeNull();
    expect(p.archetype).not.toBeNull();
    const friends = listFriends(archive, "Ava Demo", s.range);
    expect(friends[0].name).toBe("Sam Rivera");
    const conv = archive.conversations.find((c) => c.id === friends[0].id)!;
    const f = friendshipStats(conv, "Ava Demo", s.range);
    expect(f.total).toBe(friends[0].total);
    expect(f.sentByOwner + f.sentByFriend).toBe(f.total);
    expect(f.reelsShared).toBeGreaterThan(100);
    expect(f.topEmoji).not.toBeNull();
  });

  it("uses day keys consistently", () => {
    expect(Object.keys(s.activity.daily).every((k) => k.startsWith("2026-"))).toBe(true);
    expect(dayKey(Date.UTC(2026, 0, 1, 5))).toBe("2026-01-01");
  });
});
