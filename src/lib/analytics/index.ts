/**
 * Analytics engine. Pure functions over a NormalizedArchive. Every number is
 * wrapped in a Metric with its status, source, range, method and caveats.
 * Missing data → status "unavailable" (never zero).
 */
import type { Conversation, DateRange, Metric, MetricStatus, NormalizedArchive, Ranked } from "../types";
import { DAY_MS, dayKey, elapsedDays, keyToDate, longestStreak, yearRange, type Streak } from "./dates";

export interface ScreenTimeInput {
  /** "daily" = user-entered average minutes per day; "total" = user-entered measured total minutes for the period. */
  kind: "daily" | "total";
  minutes: number;
}

export interface StatsOptions {
  year: number | null;
  /** Optional custom range (overrides year). */
  range?: DateRange;
  ownerName?: string | null;
  screenTime?: ScreenTimeInput | null;
  now: number;
}

export interface DayCount {
  date: string;
  count: number;
}

export interface Stats {
  range: DateRange;
  year: number | null;
  days: number;
  activity: {
    total: Metric<number>;
    activeDays: Metric<number>;
    longestStreak: Metric<Streak>;
    mostActiveDay: Metric<DayCount>;
    mostActiveWeekday: Metric<number>;
    mostActiveMonth: Metric<number>;
    peakHour: Metric<number>;
    lateNightPct: Metric<number>;
    sessions: Metric<number>;
    monthly: number[];
    hourly: number[];
    weekdays: number[];
    daily: Record<string, number>;
  };
  likes: {
    total: Metric<number>;
    postLikes: Metric<number>;
    storyLikes: Metric<number>;
    commentLikes: Metric<number>;
    comments: Metric<number>;
    topCreators: Metric<Ranked[]>;
    uniqueCreators: Metric<number>;
    mostInOneDay: Metric<DayCount>;
    avgPerActiveDay: Metric<number>;
    topSavedCreators: Metric<Ranked[]>;
    topInteracted: Metric<Ranked[]>;
    topCommented: Metric<Ranked[]>;
  };
  reels: {
    videoViews: Metric<number>;
    identifiableReelViews: Metric<number>;
    postViews: Metric<number>;
    coverageDays: number;
    avgDailyViews: Metric<number>;
    topViewedCreators: Metric<Ranked[]>;
    peakViewingHour: Metric<number>;
    busiestViewingDay: Metric<DayCount>;
    reelsShared: Metric<number>;
    reelsReceived: Metric<number>;
    topReelRecipient: Metric<Ranked>;
    topReelSender: Metric<Ranked>;
    projectedAnnualViews: Metric<number>;
    thumbKm: Metric<number>;
  };
  screen: Metric<{ minutes: number; hours: number; days: number; movies: number; perDay: number }>;
  messages: {
    ownerResolved: boolean;
    sent: Metric<number>;
    received: Metric<number>;
    conversations: Metric<number>;
    activeConversations: Metric<number>;
    words: Metric<number>;
    topWords: Metric<Ranked[]>;
    topEmojis: Metric<Ranked[]>;
    emojiTotal: Metric<number>;
    topPeople: Metric<Ranked[]>;
    topGroup: Metric<Ranked>;
    longestStreak: Metric<Streak>;
    busiestDay: Metric<DayCount>;
    voice: Metric<number>;
    photos: Metric<number>;
    videos: Metric<number>;
    reactionsSent: Metric<number>;
    topReactions: Metric<Ranked[]>;
    replyMinutes: Metric<number>;
    calls: Metric<{ count: number; seconds: number }>;
    concentration: Metric<number>;
    perActiveDay: Metric<number>;
  };
  social: {
    followers: Metric<number>;
    following: Metric<number>;
    mutuals: Metric<number>;
    notFollowingBack: Metric<string[]>;
    youDontFollowBack: Metric<string[]>;
    newFollowing: Metric<number>;
    newFollowers: Metric<number>;
  };
  content: {
    posts: Metric<number>;
    stories: Metric<number>;
    reels: Metric<number>;
    saved: Metric<number>;
    collections: Metric<number>;
    topPostingMonth: Metric<number>;
    topPostingHour: Metric<number>;
    postingStreak: Metric<Streak>;
  };
  coverage: { area: string; status: MetricStatus; note: string }[];
}

// ───────────────────────────── helpers ─────────────────────────────

function metric<T>(value: T, status: MetricStatus, source: string, range: DateRange | null, method: string, note?: string): Metric<T> {
  return { value, status, source, range, method, note };
}
function na<T>(source: string, method: string, note = "Not included in this export."): Metric<T> {
  return { value: null, status: "unavailable", source, range: null, method, note };
}

function rank(map: Map<string, number>, n = 5): Ranked[] {
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, n)
    .map(([name, count]) => ({ name, count }));
}
function bump(map: Map<string, number>, key: string | null | undefined, by = 1) {
  if (!key) return;
  map.set(key, (map.get(key) ?? 0) + by);
}
function argmax(arr: number[]): number {
  let best = 0;
  for (let i = 1; i < arr.length; i++) if (arr[i] > arr[best]) best = i;
  return best;
}
function topDay(map: Map<string, number>): DayCount | null {
  let best: DayCount | null = null;
  for (const [date, count] of map) if (!best || count > best.count || (count === best.count && date < best.date)) best = { date, count };
  return best;
}
const sum = (arr: number[]) => arr.reduce((a, b) => a + b, 0);
function median(arr: number[]): number {
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Years that have any timestamped record, newest first. */
export function availableYears(a: NormalizedArchive): number[] {
  const years = new Map<number, number>();
  const add = (ts: number) => {
    const y = new Date(ts).getFullYear();
    years.set(y, (years.get(y) ?? 0) + 1);
  };
  a.likes.forEach((r) => add(r.ts));
  a.comments.forEach((r) => add(r.ts));
  a.saved.forEach((r) => add(r.ts));
  a.published.forEach((r) => add(r.ts));
  a.videosWatched.forEach((r) => add(r.ts));
  for (const c of a.conversations) for (const m of c.messages) add(m.ts);
  return [...years.entries()].filter(([, n]) => n >= 5).map(([y]) => y).sort((x, y) => y - x);
}

export function defaultYear(a: NormalizedArchive, now: number): number {
  const years = availableYears(a);
  const current = new Date(now).getFullYear();
  if (years.includes(current)) return current;
  return years[0] ?? current;
}

// ───────────────────────────── main ─────────────────────────────

export function computeStats(a: NormalizedArchive, opts: StatsOptions): Stats {
  const range = opts.range ?? yearRange(opts.year ?? new Date(opts.now).getFullYear());
  const inR = (ts: number) => ts >= range.start && ts < range.end;
  const days = elapsedDays(range, opts.now);
  const owner = opts.ownerName ?? a.owner.messageName;
  const p = a.present;

  // Filtered collections
  const likes = a.likes.filter((r) => inR(r.ts));
  const comments = a.comments.filter((r) => inR(r.ts));
  const saved = a.saved.filter((r) => inR(r.ts));
  const views = a.videosWatched.filter((r) => inR(r.ts));
  const postViews = a.postsViewed.filter((r) => inR(r.ts));
  const published = a.published.filter((r) => inR(r.ts));
  const searches = a.searches.filter(inR);
  const storyInteractions = a.storyInteractions.filter(inR);
  const convs = a.conversations
    .map((c) => ({ ...c, messages: c.messages.filter((m) => inR(m.ts)) }))
    .filter((c) => c.messages.length > 0);
  const hasMessages = !!p.messages;
  const ownerResolved = hasMessages && !!owner;

  // ── Activity (everything the owner did, with a timestamp) ──
  const activityTs: number[] = [];
  const interactionTs: number[] = [];
  for (const r of likes) interactionTs.push(r.ts);
  for (const r of comments) interactionTs.push(r.ts);
  for (const r of saved) interactionTs.push(r.ts);
  for (const r of published) interactionTs.push(r.ts);
  for (const t of storyInteractions) interactionTs.push(t);
  if (ownerResolved) for (const c of convs) for (const m of c.messages) if (m.sender === owner) interactionTs.push(m.ts);
  activityTs.push(...interactionTs);
  for (const r of views) activityTs.push(r.ts);
  for (const r of postViews) activityTs.push(r.ts);
  activityTs.push(...searches);

  const monthly = new Array(12).fill(0);
  const hourly = new Array(24).fill(0);
  const weekdays = new Array(7).fill(0);
  const dayMap = new Map<string, number>();
  for (const ts of activityTs) {
    const d = new Date(ts);
    monthly[d.getMonth()]++;
    hourly[d.getHours()]++;
    weekdays[d.getDay()]++;
    bump(dayMap, dayKey(ts));
  }
  const anyActivitySource = !!(p.likes || p.comments || p.saved || p.messages || p.posts || p.stories || p.videos_watched);
  const actSource = "Likes, comments, saves, sent messages, published content, views and searches";
  const actMethod = "Union of all timestamped actions in the selected period, bucketed in your local time zone.";
  const hasAct = activityTs.length > 0;
  const streak = longestStreak(dayMap.keys());
  const lateNight = hourly.slice(0, 5).reduce((s, v) => s + v, 0);
  const sortedTs = [...activityTs].sort((x, y) => x - y);
  let sessions = 0;
  for (let i = 0; i < sortedTs.length; i++) if (i === 0 || sortedTs[i] - sortedTs[i - 1] > 20 * 60_000) sessions++;

  const activity: Stats["activity"] = {
    total: anyActivitySource ? metric(interactionTs.length, "recorded", "Likes, comments, saves, sent messages, published content", range, "Count of recorded interactions (views and searches excluded).") : na("—", actMethod),
    activeDays: hasAct ? metric(dayMap.size, "calculated", actSource, range, actMethod) : na(actSource, actMethod),
    longestStreak: streak ? metric(streak, "calculated", actSource, range, "Longest run of consecutive days with at least one recorded action.") : na(actSource, actMethod),
    mostActiveDay: hasAct ? metric(topDay(dayMap)!, "calculated", actSource, range, actMethod) : na(actSource, actMethod),
    mostActiveWeekday: hasAct ? metric(argmax(weekdays), "calculated", actSource, range, actMethod) : na(actSource, actMethod),
    mostActiveMonth: hasAct ? metric(argmax(monthly), "calculated", actSource, range, actMethod) : na(actSource, actMethod),
    peakHour: hasAct ? metric(argmax(hourly), "calculated", actSource, range, actMethod) : na(actSource, actMethod),
    lateNightPct: hasAct ? metric(Math.round((lateNight / activityTs.length) * 1000) / 10, "calculated", actSource, range, "Share of actions between midnight and 5 AM local time.") : na(actSource, actMethod),
    sessions:
      activityTs.length >= 50
        ? metric(sessions, "estimated", actSource, range, "Actions more than 20 minutes apart start a new session.", "Experimental: passive scrolling without any recorded action is invisible to the export.")
        : na(actSource, "Session clustering", "Not enough timestamped activity to estimate sessions."),
    monthly,
    hourly,
    weekdays,
    daily: Object.fromEntries(dayMap),
  };

  // ── Likes & creators ──
  const postLikes = likes.filter((l) => l.kind === "post");
  const creatorLikes = new Map<string, number>();
  for (const l of postLikes) bump(creatorLikes, l.creator);
  const likeDays = new Map<string, number>();
  for (const l of likes) bump(likeDays, dayKey(l.ts));
  const savedCreators = new Map<string, number>();
  for (const s of saved) bump(savedCreators, s.creator);
  const commented = new Map<string, number>();
  for (const c of comments) bump(commented, c.mediaOwner);
  const interacted = new Map<string, number>();
  for (const l of likes) bump(interacted, l.creator);
  for (const c of comments) bump(interacted, c.mediaOwner);
  for (const s of saved) bump(interacted, s.creator);
  const likeSrc = "liked_posts.json, story_likes.json, liked_comments.json";
  const hasLikes = !!(p.likes || p.story_likes || p.comment_likes);
  const likeAvailable = (kind: "likes" | "story_likes" | "comment_likes", v: number) =>
    p[kind] ? metric(v, "recorded", `${kind}.json`, range, "Count of like records.") : na<number>(`${kind}.json`, "Count of like records.");

  const likesBlock: Stats["likes"] = {
    total: hasLikes
      ? metric(likes.length, p.likes && p.story_likes ? "recorded" : "partial", likeSrc, range, "Post, story and comment likes in the period.", p.likes && p.story_likes ? undefined : "Some like categories are missing from this export.")
      : na(likeSrc, "Count of like records."),
    postLikes: likeAvailable("likes", postLikes.length),
    storyLikes: likeAvailable("story_likes", likes.filter((l) => l.kind === "story").length),
    commentLikes: likeAvailable("comment_likes", likes.filter((l) => l.kind === "comment").length),
    comments: p.comments ? metric(comments.length, "recorded", "post_comments.json, reels_comments.json", range, "Count of comment records.") : na("post_comments.json", "Count of comment records."),
    topCreators: p.likes && creatorLikes.size ? metric(rank(creatorLikes, 10), "calculated", "liked_posts.json", range, "Post likes grouped by the account that posted.") : na("liked_posts.json", "Post likes grouped by account."),
    uniqueCreators: p.likes ? metric(creatorLikes.size, "calculated", "liked_posts.json", range, "Distinct accounts whose posts you liked.") : na("liked_posts.json", "Distinct accounts."),
    mostInOneDay: hasLikes && likeDays.size ? metric(topDay(likeDays)!, "calculated", likeSrc, range, "Day with the most like records.") : na(likeSrc, "Day with most likes."),
    avgPerActiveDay: hasLikes && likeDays.size ? metric(Math.round((likes.length / likeDays.size) * 10) / 10, "calculated", likeSrc, range, "Likes ÷ days on which you liked something.") : na(likeSrc, "Average per active day."),
    topSavedCreators: p.saved && savedCreators.size ? metric(rank(savedCreators, 10), "calculated", "saved_posts.json", range, "Saved posts grouped by account.") : na("saved_posts.json", "Saved posts by account."),
    topInteracted: interacted.size ? metric(rank(interacted, 10), "calculated", "Likes, comments, saves", range, "Likes + comments + saves per account.") : na("Likes, comments, saves", "Interactions by account."),
    topCommented: p.comments && commented.size ? metric(rank(commented, 10), "calculated", "post_comments.json", range, "Comments grouped by media owner.") : na("post_comments.json", "Comments by account."),
  };

  // ── Reels & viewing ──
  const viewSrc = "videos_watched.json";
  let coverageDays = 0;
  if (views.length) {
    // Calendar days spanned by the viewing history, inclusive.
    const first = keyToDate(dayKey(Math.min(...views.map((v) => v.ts)))).getTime();
    const last = keyToDate(dayKey(Math.max(...views.map((v) => v.ts)))).getTime();
    coverageDays = Math.round((last - first) / DAY_MS) + 1;
  }
  const viewCreators = new Map<string, number>();
  const viewHours = new Array(24).fill(0);
  const viewDays = new Map<string, number>();
  for (const v of views) {
    bump(viewCreators, v.creator);
    viewHours[new Date(v.ts).getHours()]++;
    bump(viewDays, dayKey(v.ts));
  }
  const coverageNote = coverageDays && coverageDays < days - 2 ? `Instagram only included ${coverageDays} day${coverageDays === 1 ? "" : "s"} of viewing history in this export.` : undefined;
  const viewRange = views.length ? { start: Math.min(...views.map((v) => v.ts)), end: Math.max(...views.map((v) => v.ts)) } : null;
  const viewStatus: MetricStatus = coverageNote ? "partial" : "recorded";

  // Reel shares in DMs
  const reelsTo = new Map<string, number>();
  const reelsFrom = new Map<string, number>();
  let reelsShared = 0;
  let reelsReceived = 0;
  if (ownerResolved) {
    for (const c of convs) {
      const other = c.isGroup ? null : c.participants.find((x) => x !== owner) ?? c.title;
      for (const m of c.messages) {
        if (!m.isReelShare) continue;
        if (m.sender === owner) {
          reelsShared++;
          if (other) bump(reelsTo, other);
        } else {
          reelsReceived++;
          bump(reelsFrom, m.sender);
        }
      }
    }
  }
  const projectable = views.length >= 20 && coverageDays >= 3;
  const projected = projectable ? Math.round((views.length / coverageDays) * 365) : null;
  const dmSrc = "messages/inbox/*/message_*.json";
  const reelMethod = "Shared links that point to an Instagram reel URL.";
  const reelsBlock: Stats["reels"] = {
    videoViews: p.videos_watched ? metric(views.length, viewStatus, viewSrc, viewRange, "Count of 'videos watched' records (reels and other videos).", coverageNote) : na(viewSrc, "Count of watched-video records.", "Your export did not include viewing history (Ads information → Videos watched)."),
    identifiableReelViews: views.some((v) => v.isReel) ? metric(views.filter((v) => v.isReel).length, "partial", viewSrc, viewRange, "Watched records whose URL identifies a reel.", coverageNote) : na(viewSrc, "Watched records with a reel URL.", "The export does not say which watched videos were reels."),
    postViews: p.posts_viewed ? metric(postViews.length, "partial", "posts_viewed.json", null, "Count of 'posts viewed' records.", "Instagram keeps only a short recent window of viewed posts.") : na("posts_viewed.json", "Posts viewed."),
    coverageDays,
    avgDailyViews: projectable ? metric(Math.round(views.length / coverageDays), "calculated", viewSrc, viewRange, "Watched-video records ÷ days of viewing history.") : na(viewSrc, "Average daily views", "Not enough viewing history."),
    topViewedCreators: viewCreators.size ? metric(rank(viewCreators, 10), viewStatus, viewSrc, viewRange, "Watched-video records grouped by author.", coverageNote) : na(viewSrc, "Views by author."),
    peakViewingHour: views.length >= 20 ? metric(argmax(viewHours), "calculated", viewSrc, viewRange, "Hour with the most watched-video records.", coverageNote) : na(viewSrc, "Peak viewing hour."),
    busiestViewingDay: viewDays.size ? metric(topDay(viewDays)!, "calculated", viewSrc, viewRange, "Day with the most watched-video records.") : na(viewSrc, "Busiest viewing day."),
    reelsShared: ownerResolved ? metric(reelsShared, "calculated", dmSrc, range, reelMethod, "Only shares whose link is identifiable as a reel are counted.") : na(dmSrc, reelMethod, hasMessages ? "Choose which participant is you to unlock this." : undefined),
    reelsReceived: ownerResolved ? metric(reelsReceived, "calculated", dmSrc, range, reelMethod) : na(dmSrc, reelMethod),
    topReelRecipient: reelsTo.size ? metric(rank(reelsTo, 1)[0], "calculated", dmSrc, range, "One-to-one chat that received the most reels from you.") : na(dmSrc, reelMethod),
    topReelSender: reelsFrom.size ? metric(rank(reelsFrom, 1)[0], "calculated", dmSrc, range, "Person who sent you the most reels.") : na(dmSrc, reelMethod),
    projectedAnnualViews: projected !== null ? metric(projected, "estimated", viewSrc, viewRange, `(${views.length} views ÷ ${coverageDays} days) × 365.`, `Projection from ${coverageDays} days of data — not an actual annual total.`) : na(viewSrc, "Annual projection", "Not enough viewing history to project."),
    thumbKm: projected !== null ? metric(Math.round(((projected * 0.15) / 1000) * 10) / 10, "estimated", viewSrc, viewRange, "Projected views × 15 cm, assuming one swipe of about 15 cm per video.", "A playful estimate, not a measurement.") : na(viewSrc, "Thumb travel"),
  };

  // ── Screen time ──
  let screen: Stats["screen"];
  const st = opts.screenTime;
  if (st && st.minutes > 0) {
    const minutes = st.kind === "daily" ? Math.round(st.minutes * days) : Math.round(st.minutes);
    const perDay = st.kind === "daily" ? st.minutes : Math.round(st.minutes / days);
    screen = metric(
      { minutes, hours: Math.round(minutes / 60), days: Math.round((minutes / 1440) * 10) / 10, movies: Math.floor(minutes / 120), perDay },
      st.kind === "daily" ? "estimated" : "recorded",
      "Entered by you",
      range,
      st.kind === "daily" ? `${st.minutes} min/day (your entry) × ${days} days.` : "Total minutes entered by you from your device's screen-time report.",
      st.kind === "daily" ? "Projection from your average — Instagram exports don't contain screen time." : "User-reported measurement.",
    );
  } else screen = na("Device screen-time report", "Instagram exports don't include screen time. Add your daily average to see it.", "Not entered.");

  // ── Messages ──
  let sent = 0, received = 0, words = 0, voice = 0, photos = 0, videos = 0, emojiTotal = 0, reactionsSent = 0, calls = 0, callSeconds = 0;
  const wordMap = new Map<string, number>();
  const emojiMap = new Map<string, number>();
  const reactionMap = new Map<string, number>();
  const people = new Map<string, number>();
  const groups = new Map<string, number>();
  const msgDays = new Map<string, number>();
  const replyDeltas: number[] = [];
  let activeConversations = 0;
  for (const c of convs) {
    if (c.messages.length >= 10) activeConversations++;
    if (c.isGroup) bump(groups, c.title, c.messages.length);
    else bump(people, c.participants.find((x) => x !== owner) ?? c.title, c.messages.length);
    let prev: Conversation["messages"][number] | null = null;
    for (const m of c.messages) {
      if (m.isCall) {
        calls++;
        callSeconds += m.callSeconds ?? 0;
      }
      for (const r of m.reactions) {
        if (r.actor === owner) {
          reactionsSent++;
          bump(reactionMap, r.emoji);
        }
      }
      if (ownerResolved && m.sender === owner) {
        sent++;
        words += m.wordCount;
        voice += m.audio;
        photos += m.photos;
        videos += m.videos;
        for (const t of m.tokens) bump(wordMap, t);
        for (const e of m.emojis) {
          bump(emojiMap, e);
          emojiTotal++;
        }
        bump(msgDays, dayKey(m.ts));
        if (!c.isGroup && prev && prev.sender !== owner) {
          const delta = m.ts - prev.ts;
          if (delta > 0 && delta < DAY_MS) replyDeltas.push(delta / 60_000);
        }
      } else if (ownerResolved) received++;
      prev = m;
    }
  }
  const total1to1 = sum([...people.values()]);
  const topPerson = rank(people, 1)[0];
  const msgStreak = longestStreak(msgDays.keys());
  const needOwner = <T,>(src: string, method: string): Metric<T> =>
    hasMessages ? na<T>(src, method, "Choose which participant is you to unlock this.") : na<T>(src, method, "Messages weren't included in this export.");
  const mB = (v: number, method: string, status: MetricStatus = "calculated") => (ownerResolved ? metric(v, status, dmSrc, range, method) : needOwner<number>(dmSrc, method));

  const messages: Stats["messages"] = {
    ownerResolved,
    sent: mB(sent, "Messages where you are the sender.", "recorded"),
    received: mB(received, "Messages sent by other participants.", "recorded"),
    conversations: hasMessages ? metric(convs.length, "recorded", dmSrc, range, "Threads with at least one message in the period.") : na(dmSrc, "Threads"),
    activeConversations: hasMessages ? metric(activeConversations, "calculated", dmSrc, range, "Threads with 10+ messages in the period.") : na(dmSrc, "Threads"),
    words: mB(words, "Word tokens in text you typed (automatic notices excluded)."),
    topWords: ownerResolved && wordMap.size ? metric(rank(wordMap, 10), "calculated", dmSrc, range, "Most frequent words you typed, common filler words removed.") : needOwner(dmSrc, "Top words"),
    topEmojis: ownerResolved && emojiMap.size ? metric(rank(emojiMap, 5), "calculated", dmSrc, range, "Emoji grapheme clusters in messages you typed (reactions excluded).") : needOwner(dmSrc, "Top emojis"),
    emojiTotal: mB(emojiTotal, "Emoji in messages you typed."),
    topPeople: people.size ? metric(rank(people, 5), "recorded", dmSrc, range, "One-to-one threads ranked by total messages (both directions).") : na(dmSrc, "Top people"),
    topGroup: groups.size ? metric(rank(groups, 1)[0], "recorded", dmSrc, range, "Group thread with the most messages.") : na(dmSrc, "Group chats", hasMessages ? "No group chats in this period." : undefined),
    longestStreak: msgStreak ? metric(msgStreak, "calculated", dmSrc, range, "Consecutive days on which you sent at least one message.") : needOwner(dmSrc, "Messaging streak"),
    busiestDay: msgDays.size ? metric(topDay(msgDays)!, "calculated", dmSrc, range, "Day you sent the most messages.") : needOwner(dmSrc, "Busiest day"),
    voice: mB(voice, "Audio attachments you sent."),
    photos: mB(photos, "Photo attachments you sent."),
    videos: mB(videos, "Video attachments you sent."),
    reactionsSent: mB(reactionsSent, "Reactions you added to messages."),
    topReactions: reactionMap.size ? metric(rank(reactionMap, 5), "calculated", dmSrc, range, "Reactions you added, by emoji.") : needOwner(dmSrc, "Reactions"),
    replyMinutes:
      replyDeltas.length >= 20
        ? metric(Math.round(median(replyDeltas)), "estimated", dmSrc, range, "Median gap between a friend's message and your next message in 1:1 chats (gaps over 24h ignored).", "Approximate: the export has no read receipts.")
        : needOwner(dmSrc, "Reply time"),
    calls: hasMessages ? metric({ count: calls, seconds: callSeconds }, "recorded", dmSrc, range, "Call records with durations, where Instagram includes them.", "Many exports omit calls.") : na(dmSrc, "Calls"),
    concentration: ownerResolved && total1to1 > 0 && topPerson ? metric(Math.round((topPerson.count / total1to1) * 100), "calculated", dmSrc, range, "Share of 1:1 messages that are with your top person.") : needOwner(dmSrc, "Concentration"),
    perActiveDay: ownerResolved && msgDays.size ? metric(Math.round(sent / Math.max(1, activity.activeDays.value ?? 1)), "calculated", dmSrc, range, "Messages sent ÷ active days.") : needOwner(dmSrc, "Messages per day"),
  };

  // ── Social ──
  const followerSet = new Set(a.followers.map((f) => f.username));
  const followingSet = new Set(a.following.map((f) => f.username));
  const hasF = !!p.followers;
  const hasG = !!p.following;
  const both = hasF && hasG;
  const relSrc = "followers_*.json, following.json";
  const snapshot = "Snapshot at export time — Instagram doesn't keep a history of unfollows.";
  const social: Stats["social"] = {
    followers: hasF ? metric(followerSet.size, "recorded", "followers_*.json", null, "Accounts following you when the export was created.", snapshot) : na("followers_*.json", "Followers"),
    following: hasG ? metric(followingSet.size, "recorded", "following.json", null, "Accounts you followed when the export was created.", snapshot) : na("following.json", "Following"),
    mutuals: both ? metric([...followerSet].filter((u) => followingSet.has(u)).length, "calculated", relSrc, null, "Accounts in both lists.", snapshot) : na(relSrc, "Mutuals"),
    notFollowingBack: both ? metric([...followingSet].filter((u) => !followerSet.has(u)).sort(), "calculated", relSrc, null, "Accounts you follow that aren't in your followers list.", snapshot) : na(relSrc, "Not following back"),
    youDontFollowBack: both ? metric([...followerSet].filter((u) => !followingSet.has(u)).sort(), "calculated", relSrc, null, "Followers you don't follow.", snapshot) : na(relSrc, "Fans"),
    newFollowing: hasG ? metric(a.following.filter((f) => f.ts && inR(f.ts)).length, "recorded", "following.json", range, "Accounts you currently follow whose follow date falls in the period.", "Accounts you followed and later unfollowed aren't in the export.") : na("following.json", "New following"),
    newFollowers: hasF ? metric(a.followers.filter((f) => f.ts && inR(f.ts)).length, "recorded", "followers_*.json", range, "Current followers whose follow date falls in the period.", "People who followed and then unfollowed aren't in the export.") : na("followers_*.json", "New followers"),
  };

  // ── Content ──
  const posts = published.filter((x) => x.kind === "post");
  const stories = published.filter((x) => x.kind === "story");
  const reelsPub = published.filter((x) => x.kind === "reel");
  const pubMonths = new Array(12).fill(0);
  const pubHours = new Array(24).fill(0);
  for (const x of published) {
    const d = new Date(x.ts);
    pubMonths[d.getMonth()]++;
    pubHours[d.getHours()]++;
  }
  const pubStreak = longestStreak(published.map((x) => dayKey(x.ts)));
  const pubSrc = "content/posts_1.json, stories.json, reels.json";
  const content: Stats["content"] = {
    posts: p.posts ? metric(posts.length, "recorded", "posts_1.json", range, "Posts you published.") : na("posts_1.json", "Posts", "No posts file in this export (you may not have posted)."),
    stories: p.stories ? metric(stories.length, "recorded", "stories.json", range, "Stories you published.") : na("stories.json", "Stories"),
    reels: p.reels ? metric(reelsPub.length, "recorded", "reels.json", range, "Reels you published.") : na("reels.json", "Reels"),
    saved: p.saved ? metric(saved.length, "recorded", "saved_posts.json", range, "Posts saved in the period.", "Only items still saved at export time are included.") : na("saved_posts.json", "Saved posts"),
    collections: p.collections ? metric(a.collections.length, "recorded", "saved_collections.json", null, "Saved collections at export time.") : na("saved_collections.json", "Collections"),
    topPostingMonth: published.length ? metric(argmax(pubMonths), "calculated", pubSrc, range, "Month with most published items.") : na(pubSrc, "Posting month"),
    topPostingHour: published.length ? metric(argmax(pubHours), "calculated", pubSrc, range, "Hour with most published items.") : na(pubSrc, "Posting hour"),
    postingStreak: pubStreak ? metric(pubStreak, "calculated", pubSrc, range, "Consecutive days with something published.") : na(pubSrc, "Posting streak"),
  };

  const coverage: Stats["coverage"] = [
    { area: "Likes", status: hasLikes ? likesBlock.total.status : "unavailable", note: hasLikes ? `${likes.length.toLocaleString()} like records` : "No likes file found" },
    { area: "Comments", status: p.comments ? "recorded" : "unavailable", note: p.comments ? `${comments.length.toLocaleString()} comments` : "No comments file found" },
    { area: "Messages", status: hasMessages ? (ownerResolved ? "recorded" : "partial") : "unavailable", note: hasMessages ? `${convs.length} conversations${ownerResolved ? "" : " · owner not identified"}` : "No inbox folder found" },
    { area: "Viewing history", status: p.videos_watched ? viewStatus : "unavailable", note: p.videos_watched ? `${coverageDays} days of watched videos` : "Not included (Ads information)" },
    { area: "Saved posts", status: p.saved ? "recorded" : "unavailable", note: p.saved ? `${saved.length.toLocaleString()} saved` : "No saved_posts.json" },
    { area: "Followers & following", status: both ? "recorded" : hasF || hasG ? "partial" : "unavailable", note: "Snapshot at export time" },
    { area: "Published content", status: p.posts || p.stories || p.reels ? "recorded" : "unavailable", note: `${published.length} items` },
    { area: "Screen time", status: screen.status, note: screen.status === "unavailable" ? "Not in exports — enter it yourself" : screen.method },
  ];

  return { range, year: opts.range ? null : opts.year, days, activity, likes: likesBlock, reels: reelsBlock, screen, messages, social, content, coverage };
}
