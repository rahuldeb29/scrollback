/**
 * Deterministic personality engine. Each "dimension" is scored 0..1 from
 * normalised metrics, but only when its minimum sample size is met —
 * unavailable data is never treated as zero. Meme personality and the general
 * Instagram archetype are two different costumes over the same dimensions.
 *
 * This is for fun. It is not a psychological assessment and makes no claims
 * about how users compare with anyone else.
 */
import type { Stats } from "../analytics";

export type Dimension =
  | "yapper"
  | "night"
  | "collector"
  | "dealer"
  | "observer"
  | "dramatic"
  | "main"
  | "commenter"
  | "bestie"
  | "reactor"
  | "butterfly"
  | "liker"
  | "chill";

export interface Evidence {
  label: string;
  value: string;
}

export interface DimensionScore {
  id: Dimension;
  score: number;
  evidence: Evidence[];
  why: string;
}

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const pct = (n: number) => `${Math.round(n)}%`;

export function scoreDimensions(s: Stats): DimensionScore[] {
  const out: DimensionScore[] = [];
  const v = <T,>(m: { value: T | null }) => m.value;
  const active = v(s.activity.activeDays) ?? 0;
  const sent = v(s.messages.sent);
  const likes = v(s.likes.total);
  const saved = v(s.content.saved);
  const comments = v(s.likes.comments);
  const lateNight = v(s.activity.lateNightPct);
  const reelsShared = v(s.reels.reelsShared);
  const emojiTotal = v(s.messages.emojiTotal);
  const reactions = v(s.messages.reactionsSent);
  const conc = v(s.messages.concentration);
  const activeConvs = v(s.messages.activeConversations);
  const views = v(s.reels.avgDailyViews);
  const posts = (v(s.content.posts) ?? 0) + (v(s.content.stories) ?? 0) + (v(s.content.reels) ?? 0);
  const pubAvailable = s.content.posts.status !== "unavailable" || s.content.stories.status !== "unavailable" || s.content.reels.status !== "unavailable";
  const months = Math.max(1, s.days / 30.4);

  if (sent !== null && sent >= 200 && active >= 14) {
    const perDay = sent / active;
    out.push({
      id: "yapper",
      score: clamp(perDay / 70),
      why: `You sent about ${fmt(perDay)} messages for every day you were active.`,
      evidence: [
        { label: "Messages sent", value: fmt(sent) },
        { label: "Per active day", value: fmt(perDay) },
        { label: "Words typed", value: fmt(v(s.messages.words) ?? 0) },
      ],
    });
  }
  if (lateNight !== null && active >= 14 && (s.activity.total.value ?? 0) >= 200) {
    out.push({
      id: "night",
      score: clamp((lateNight - 8) / 22),
      why: `${pct(lateNight)} of your recorded activity happened between midnight and 5 AM.`,
      evidence: [
        { label: "After-midnight activity", value: pct(lateNight) },
        { label: "Peak hour", value: hourLabel(v(s.activity.peakHour)) },
        { label: "Active days", value: fmt(active) },
      ],
    });
  }
  if (saved !== null && likes !== null && saved >= 50 && likes >= 100) {
    const ratio = saved / likes;
    out.push({
      id: "collector",
      score: clamp(ratio / 0.22),
      why: `You saved ${fmt(saved)} posts — ${Math.round(ratio * 100)} saves for every 100 likes.`,
      evidence: [
        { label: "Posts saved", value: fmt(saved) },
        { label: "Saves per 100 likes", value: fmt(ratio * 100) },
        { label: "Collections", value: fmt(v(s.content.collections) ?? 0) },
      ],
    });
  }
  if (reelsShared !== null && sent !== null && reelsShared >= 30 && sent >= 100) {
    const ratio = reelsShared / sent;
    const top = v(s.reels.topReelRecipient);
    out.push({
      id: "dealer",
      score: clamp(ratio / 0.18) * 0.7 + clamp(reelsShared / 1500) * 0.3,
      why: `${fmt(reelsShared)} of the messages you sent were reels.`,
      evidence: [
        { label: "Reels shared", value: fmt(reelsShared) },
        { label: "Of your messages", value: pct(ratio * 100) },
        { label: "Top customer", value: top ? top.name : "—" },
      ],
    });
  }
  if (views !== null && s.reels.coverageDays >= 5 && likes !== null && active >= 14) {
    const interactionsPerDay = (likes + (comments ?? 0)) / Math.max(1, active);
    const ratio = views / Math.max(1, interactionsPerDay);
    out.push({
      id: "observer",
      score: clamp((ratio - 2) / 18),
      why: `For every like or comment you left, you watched about ${fmt(ratio)} videos.`,
      evidence: [
        { label: "Videos per day", value: fmt(views) },
        { label: "Views per interaction", value: fmt(ratio) },
        { label: "Comments", value: fmt(comments ?? 0) },
      ],
    });
  }
  if (emojiTotal !== null && sent !== null && sent >= 200) {
    const ratio = emojiTotal / sent;
    const top = v(s.messages.topEmojis)?.[0];
    out.push({
      id: "dramatic",
      score: clamp(ratio / 0.55),
      why: `You used ${fmt(emojiTotal)} emoji across ${fmt(sent)} messages.`,
      evidence: [
        { label: "Emoji used", value: fmt(emojiTotal) },
        { label: "Per 10 messages", value: fmt(ratio * 10) },
        { label: "Favourite", value: top ? top.name : "—" },
      ],
    });
  }
  if (pubAvailable && active >= 14) {
    const perMonth = posts / months;
    out.push({
      id: "main",
      score: clamp(perMonth / 14),
      why: `You published ${fmt(posts)} posts, stories and reels — about ${fmt(perMonth)} a month.`,
      evidence: [
        { label: "Posts", value: fmt(v(s.content.posts) ?? 0) },
        { label: "Stories", value: fmt(v(s.content.stories) ?? 0) },
        { label: "Reels", value: fmt(v(s.content.reels) ?? 0) },
      ],
    });
  }
  if (comments !== null && comments >= 30 && active >= 14) {
    const perDay = comments / active;
    const top = v(s.likes.topCommented)?.[0];
    out.push({
      id: "commenter",
      score: clamp(perDay / 2.5),
      why: `You left ${fmt(comments)} comments.`,
      evidence: [
        { label: "Comments", value: fmt(comments) },
        { label: "Per active day", value: (Math.round(perDay * 10) / 10).toString() },
        { label: "Most commented on", value: top ? `@${top.name}` : "—" },
      ],
    });
  }
  if (conc !== null && sent !== null && sent >= 300) {
    const top = v(s.messages.topPeople)?.[0];
    out.push({
      id: "bestie",
      score: clamp((conc - 25) / 45),
      why: `${pct(conc)} of your one-to-one messages were with one person.`,
      evidence: [
        { label: "Share of 1:1 chats", value: pct(conc) },
        { label: "Messages together", value: top ? fmt(top.count) : "—" },
        { label: "Messaging streak", value: `${v(s.messages.longestStreak)?.days ?? 0} days` },
      ],
    });
  }
  if (reactions !== null && sent !== null && reactions >= 50 && sent >= 100) {
    const ratio = reactions / sent;
    const top = v(s.messages.topReactions)?.[0];
    out.push({
      id: "reactor",
      score: clamp(ratio / 0.35),
      why: `You reacted to messages ${fmt(reactions)} times.`,
      evidence: [
        { label: "Reactions", value: fmt(reactions) },
        { label: "Per 10 messages", value: fmt(ratio * 10) },
        { label: "Go-to reaction", value: top ? top.name : "—" },
      ],
    });
  }
  if (activeConvs !== null && activeConvs >= 5) {
    out.push({
      id: "butterfly",
      score: clamp((activeConvs - 4) / 26),
      why: `You kept ${fmt(activeConvs)} conversations going with 10+ messages each.`,
      evidence: [
        { label: "Active chats", value: fmt(activeConvs) },
        { label: "Conversations", value: fmt(v(s.messages.conversations) ?? 0) },
        { label: "Group chat MVP", value: v(s.messages.topGroup)?.name ?? "—" },
      ],
    });
  }
  if (likes !== null && likes >= 200 && active >= 14) {
    const perDay = likes / active;
    out.push({
      id: "liker",
      score: clamp(perDay / 70),
      why: `You double-tapped about ${fmt(perDay)} times per active day.`,
      evidence: [
        { label: "Likes", value: fmt(likes) },
        { label: "Per active day", value: fmt(perDay) },
        { label: "Creators liked", value: fmt(v(s.likes.uniqueCreators) ?? 0) },
      ],
    });
  }
  if (active >= 14) {
    // Chill: present but measured. Scores higher when every other dimension is low.
    const maxOther = out.reduce((m, d) => Math.max(m, d.score), 0);
    out.push({
      id: "chill",
      score: clamp(0.5 - maxOther * 0.5 + (active < 120 ? 0.1 : 0)),
      why: `Active on ${fmt(active)} days, with nothing pushed to the extreme.`,
      evidence: [
        { label: "Active days", value: fmt(active) },
        { label: "Interactions", value: fmt(v(s.activity.total) ?? 0) },
        { label: "Peak hour", value: hourLabel(v(s.activity.peakHour)) },
      ],
    });
  }
  return out.sort((a, b) => b.score - a.score);
}

function hourLabel(h: number | null): string {
  if (h === null) return "—";
  return `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "AM" : "PM"}`;
}

// ───────────────────────────── Meme personalities ─────────────────────────────

export type MemeId =
  | "chill-guy"
  | "meme-dealer"
  | "yapping-cat"
  | "side-eye-cat"
  | "midnight-scroller"
  | "the-collector"
  | "dramatic-cat"
  | "main-character"
  | "keyboard-warrior"
  | "loyal-bestie"
  | "reaction-machine"
  | "social-butterfly";

export interface MemeProfile {
  id: MemeId;
  title: string;
  caption: string;
  bg: string;
  ink: string;
  accent: string;
}

export const MEMES: Record<MemeId, MemeProfile> = {
  "chill-guy": { id: "chill-guy", title: "Chill Guy", caption: "You're just here for the vibes.", bg: "#C7A5FF", ink: "#141019", accent: "#E5FF32" },
  "meme-dealer": { id: "meme-dealer", title: "The Meme Dealer", caption: "Your friends don't need Instagram. They have you.", bg: "#FF56C7", ink: "#141019", accent: "#E5FF32" },
  "yapping-cat": { id: "yapping-cat", title: "Yapping Cat", caption: "Your DMs have their own podcast.", bg: "#E5FF32", ink: "#141019", accent: "#FF56C7" },
  "side-eye-cat": { id: "side-eye-cat", title: "Side-Eye Cat", caption: "Watching everything. Saying nothing.", bg: "#FF793D", ink: "#141019", accent: "#7800F5" },
  "midnight-scroller": { id: "midnight-scroller", title: "Midnight Scroller", caption: "Sleep is a suggestion.", bg: "#141019", ink: "#FFFFFF", accent: "#C7A5FF" },
  "the-collector": { id: "the-collector", title: "The Collector", caption: "Your saved folder is a digital museum.", bg: "#FFF5DE", ink: "#141019", accent: "#FF56C7" },
  "dramatic-cat": { id: "dramatic-cat", title: "Dramatic Cat", caption: "Every minor inconvenience deserves a reaction.", bg: "#343CFF", ink: "#FFFFFF", accent: "#E5FF32" },
  "main-character": { id: "main-character", title: "Main Character", caption: "Everyone else is just part of the plot.", bg: "#7800F5", ink: "#FFFFFF", accent: "#E5FF32" },
  "keyboard-warrior": { id: "keyboard-warrior", title: "Keyboard Warrior", caption: "The comment section knows your name.", bg: "#FF793D", ink: "#141019", accent: "#343CFF" },
  "loyal-bestie": { id: "loyal-bestie", title: "Loyal Bestie", caption: "One person got the entire director's cut.", bg: "#FF56C7", ink: "#141019", accent: "#FFF5DE" },
  "reaction-machine": { id: "reaction-machine", title: "The Reaction Machine", caption: "A full conversation, but make it emojis.", bg: "#E5FF32", ink: "#141019", accent: "#343CFF" },
  "social-butterfly": { id: "social-butterfly", title: "The Social Butterfly", caption: "Somehow you're in every group chat.", bg: "#C7A5FF", ink: "#141019", accent: "#FF793D" },
};

const MEME_FOR: Record<Dimension, MemeId> = {
  yapper: "yapping-cat",
  night: "midnight-scroller",
  collector: "the-collector",
  dealer: "meme-dealer",
  observer: "side-eye-cat",
  dramatic: "dramatic-cat",
  main: "main-character",
  commenter: "keyboard-warrior",
  bestie: "loyal-bestie",
  reactor: "reaction-machine",
  butterfly: "social-butterfly",
  liker: "chill-guy",
  chill: "chill-guy",
};

// ───────────────────────────── Archetypes ─────────────────────────────

export type ArchetypeId =
  | "certified-yapper"
  | "midnight-scroller"
  | "silent-observer"
  | "reel-dealer"
  | "collector"
  | "serial-liker"
  | "social-butterfly"
  | "main-character"
  | "loyal-bestie"
  | "commentator"
  | "emoji-addict"
  | "occasional-visitor";

export interface Archetype {
  id: ArchetypeId;
  title: string;
  bullets: string[];
  bg: string;
  body: string;
  accent: string;
}

export const ARCHETYPES: Record<ArchetypeId, Archetype> = {
  "certified-yapper": { id: "certified-yapper", title: "The Certified Yapper", bullets: ["High message activity", "Loves a long reply", "Your DMs are never quiet"], bg: "#E5FF32", body: "#C7A5FF", accent: "#7800F5" },
  "midnight-scroller": { id: "midnight-scroller", title: "The Midnight Scroller", bullets: ["Peak hours after dark", "Owns the 2 AM feed", "Sleep can wait"], bg: "#141019", body: "#343CFF", accent: "#E5FF32" },
  "silent-observer": { id: "silent-observer", title: "The Silent Observer", bullets: ["Watches way more than posts", "Rarely leaves a trace", "Knows everything anyway"], bg: "#C7A5FF", body: "#FFF5DE", accent: "#7800F5" },
  "reel-dealer": { id: "reel-dealer", title: "The Reel Dealer", bullets: ["Shares reels on sight", "Friends' feeds run on you", "Always has the link"], bg: "#FF793D", body: "#FF56C7", accent: "#E5FF32" },
  collector: { id: "collector", title: "The Collector", bullets: ["Saves everything", "Recipes you'll make someday", "Bookmarks as a lifestyle"], bg: "#FFF5DE", body: "#E5FF32", accent: "#FF56C7" },
  "serial-liker": { id: "serial-liker", title: "The Serial Liker", bullets: ["Double-taps on autopilot", "Generous with hearts", "Every creator's favourite"], bg: "#FF56C7", body: "#E5FF32", accent: "#7800F5" },
  "social-butterfly": { id: "social-butterfly", title: "The Social Butterfly", bullets: ["In every group chat", "Many conversations, all alive", "Never leaves anyone on read"], bg: "#343CFF", body: "#FF56C7", accent: "#E5FF32" },
  "main-character": { id: "main-character", title: "The Main Character", bullets: ["Posts with confidence", "Stories on rotation", "The feed is your stage"], bg: "#7800F5", body: "#E5FF32", accent: "#FF56C7" },
  "loyal-bestie": { id: "loyal-bestie", title: "The Loyal Bestie", bullets: ["One chat to rule them all", "Daily check-ins", "Ride or die energy"], bg: "#FF56C7", body: "#FFF5DE", accent: "#7800F5" },
  commentator: { id: "commentator", title: "The Commentator", bullets: ["Comment section regular", "Has an opinion, shares it", "First to reply"], bg: "#E5FF32", body: "#FF793D", accent: "#141019" },
  "emoji-addict": { id: "emoji-addict", title: "The Emoji Addict", bullets: ["Speaks fluent emoji", "Reacts before reading", "Every feeling, illustrated"], bg: "#343CFF", body: "#E5FF32", accent: "#FF56C7" },
  "occasional-visitor": { id: "occasional-visitor", title: "The Occasional Visitor", bullets: ["Drops in, drops out", "Healthy relationship with the app", "Mysterious and calm"], bg: "#C7A5FF", body: "#FF793D", accent: "#141019" },
};

const ARCH_FOR: Record<Dimension, ArchetypeId> = {
  yapper: "certified-yapper",
  night: "midnight-scroller",
  collector: "collector",
  dealer: "reel-dealer",
  observer: "silent-observer",
  dramatic: "emoji-addict",
  main: "main-character",
  commenter: "commentator",
  bestie: "loyal-bestie",
  reactor: "emoji-addict",
  butterfly: "social-butterfly",
  liker: "serial-liker",
  chill: "occasional-visitor",
};

export interface PersonalityResult {
  meme: { profile: MemeProfile; dimension: DimensionScore; secondary: MemeProfile | null } | null;
  archetype: { profile: Archetype; dimension: DimensionScore } | null;
  reason?: string;
}

const MIN_SCORE = 0.25;

export function classify(s: Stats): PersonalityResult {
  const dims = scoreDimensions(s);
  if (!dims.length) return { meme: null, archetype: null, reason: "Not enough activity in this export to pick a personality fairly (we need at least 14 active days)." };
  const eligible = dims.filter((d) => d.score >= MIN_SCORE || d.id === "chill");
  const top = eligible[0] ?? dims.find((d) => d.id === "chill") ?? dims[0];
  const meme = MEMES[MEME_FOR[top.id]];
  const runner = eligible.find((d) => d.id !== top.id && MEME_FOR[d.id] !== meme.id);
  const secondary = runner && top.score - runner.score <= 0.1 && runner.score >= MIN_SCORE ? MEMES[MEME_FOR[runner.id]] : null;

  // Archetype: prefer a different dimension so the two reveals don't repeat each other.
  const alt = eligible.find((d) => d.id !== top.id && d.id !== "chill" && d.score >= Math.max(MIN_SCORE, top.score * 0.5));
  const archDim = alt ?? top;
  return {
    meme: { profile: meme, dimension: top, secondary },
    archetype: { profile: ARCHETYPES[ARCH_FOR[archDim.id]], dimension: archDim },
  };
}
