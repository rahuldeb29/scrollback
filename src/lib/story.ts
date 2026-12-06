import type { Stats } from "./analytics";
import type { PersonalityResult } from "./personality";
import type { SharePrefs } from "./store";

export interface StoryData {
  stats: Stats;
  personality: PersonalityResult | null;
  demo: boolean;
  name: string;
  year: number;
  prefs: SharePrefs;
  /** The owner's Instagram username from the export, when present. */
  ownerUsername?: string | null;
}

export type SlideId =
  | "intro"
  | "rewind"
  | "time"
  | "likes"
  | "reels"
  | "creators"
  | "favourite"
  | "bestie"
  | "top5"
  | "emoji"
  | "afterhours"
  | "activity"
  | "collector"
  | "maincharacter"
  | "social"
  | "dealer"
  | "yapper"
  | "meme"
  | "archetype"
  | "recap"
  | "outro";

export const SLIDE_TITLES: Record<SlideId, string> = {
  intro: "Your Instagram Wrapped",
  rewind: "Let's rewind",
  time: "Your time",
  likes: "The double tap",
  reels: "Reel scrolling",
  creators: "Top creators",
  favourite: "Favourite creator",
  bestie: "Instagram bestie",
  top5: "Your top five people",
  emoji: "Emoji of the year",
  afterhours: "After hours",
  activity: "Your activity",
  collector: "The collector",
  maincharacter: "Main character energy",
  social: "Your social circle",
  dealer: "The reel dealer",
  yapper: "The yapper",
  meme: "Meme personality",
  archetype: "Your personality",
  recap: "Final recap",
  outro: "Same time next year?",
};

/** Builds the slide sequence from what the data actually supports. */
export function buildSlides(d: StoryData): SlideId[] {
  const s = d.stats;
  const p = d.prefs;
  const ok = (m: { status: string; value: unknown }) => m.status !== "unavailable" && m.value !== null;
  const out: SlideId[] = ["intro", "rewind"];
  if (ok(s.screen) && !p.hideScreenTime) out.push("time");
  if (ok(s.likes.total) && (s.likes.total.value ?? 0) > 0) out.push("likes");
  if (ok(s.reels.projectedAnnualViews) || (ok(s.reels.videoViews) && (s.reels.videoViews.value ?? 0) > 0)) out.push("reels");
  const creators = s.likes.topCreators.value ?? [];
  if (creators.length >= 3) out.push("creators");
  if (creators.length >= 1) out.push("favourite");
  if (!p.hideMessages) {
    const people = s.messages.topPeople.value ?? [];
    if (people.length >= 1) out.push("bestie");
    if (people.length >= 3) out.push("top5");
    if ((s.messages.topEmojis.value ?? []).length) out.push("emoji");
  }
  if (ok(s.activity.peakHour)) out.push("afterhours");
  if ((s.activity.activeDays.value ?? 0) >= 7) out.push("activity");
  if ((s.content.saved.value ?? 0) > 0) out.push("collector");
  if (ok(s.content.posts) || ok(s.content.stories) || ok(s.content.reels)) out.push("maincharacter");
  if (ok(s.social.followers) && !p.hideFollowers) out.push("social");
  if (!p.hideMessages) {
    if ((s.reels.reelsShared.value ?? 0) > 0) out.push("dealer");
    if ((s.messages.words.value ?? 0) > 0) out.push("yapper");
  }
  if (d.personality?.meme) out.push("meme");
  if (d.personality?.archetype) out.push("archetype");
  out.push("recap", "outro");
  return out;
}

export function hideName(name: string, prefs: SharePrefs, fallback: string): string {
  return prefs.hideUsernames ? fallback : name;
}

export function novelCompare(words: number): string {
  const novel = 90_000; // a typical novel is ~70k–100k words
  const n = words / novel;
  if (n >= 1.5) return `That's about ${Math.round(n * 10) / 10} novels.`;
  if (n >= 0.9) return "That's about one entire novel.";
  if (n >= 0.3) return `That's ${Math.round(n * 100)}% of a novel.`;
  return `That's about ${Math.max(1, Math.round(words / 250))} pages of a book.`;
}
