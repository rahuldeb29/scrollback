"use client";
/**
 * Share targets: one per story. A target knows how to render its story with a
 * given set of privacy preferences. Preferences are applied to the *data* before
 * anything is rendered, so hidden values never reach the pixels of an export.
 */
import type { ReactNode } from "react";
import type { SharePrefs } from "@/lib/store";
import { SLIDE_TITLES, type SlideId, type StoryData } from "@/lib/story";
import type { FriendshipStats } from "@/lib/friendship";
import { Slide, SLIDE_BG } from "../story/slides";
import { exportDuration } from "../story/timing";
import type { Roast } from "@/lib/roast";
import { RoastSlide, roastBg } from "../story/roast-slide";
import { FRIEND_BG, FRIEND_TITLES, FriendSlide, type FriendSlideId } from "../friendship/slides";

export interface ShareTarget {
  /** Stable id (used to key cached renders). */
  id: string;
  title: string;
  bg: string;
  /** Filename part, e.g. "top-creators". */
  slug: string;
  year: number;
  /** Animation length in seconds. */
  duration: number;
  render: (prefs: SharePrefs) => ReactNode;
  prefs: SharePrefs;
}

const SLUGS: Partial<Record<SlideId, string>> = {
  intro: "intro",
  rewind: "rewind",
  time: "time-on-instagram",
  likes: "double-tap",
  reels: "reel-scrolling",
  creators: "top-creators",
  favourite: "favourite-creator",
  bestie: "instagram-bestie",
  top5: "top-five-people",
  emoji: "emoji-of-the-year",
  afterhours: "after-hours",
  activity: "activity",
  collector: "the-collector",
  maincharacter: "main-character",
  social: "social-circle",
  dealer: "reel-dealer",
  yapper: "the-yapper",
  meme: "meme-personality",
  archetype: "personality",
  recap: "annual-recap",
  outro: "see-you-next-year",
};

export const slugFor = (id: string) => SLUGS[id as SlideId] ?? id.replace(/[^a-z0-9]+/gi, "-").toLowerCase();

/** Story data with the share preferences baked in (display name override included). */
export function withPrefs(d: StoryData, prefs: SharePrefs): StoryData {
  return { ...d, prefs, name: prefs.displayName.trim() };
}

export function wrappedTarget(id: SlideId, d: StoryData): ShareTarget {
  return {
    id: `wrapped:${id}`,
    title: SLIDE_TITLES[id],
    bg: SLIDE_BG[id],
    slug: slugFor(id),
    year: d.year,
    duration: exportDuration(id),
    prefs: d.prefs,
    // The outro renders without its interactive buttons.
    render: (prefs) => <Slide id={id} d={withPrefs(d, prefs)} />,
  };
}

export function friendshipTarget(id: FriendSlideId, f: FriendshipStats, d: StoryData, owner: string): ShareTarget {
  return {
    id: `friendship:${id}:${f.friend}`,
    title: FRIEND_TITLES[id],
    bg: FRIEND_BG[id],
    slug: id === "f-recap" ? "friendship-wrapped" : `friendship-${id.replace(/^f-/, "")}`,
    year: d.year,
    duration: exportDuration(id),
    prefs: d.prefs,
    render: (prefs) => {
      const display = prefs.displayName.trim();
      const names = { you: prefs.hideUsernames ? "You" : display || owner.split(" ")[0] || "You", friend: prefs.hideUsernames ? "Your friend" : f.friend };
      return <FriendSlide id={id} f={f} names={names} d={withPrefs(d, prefs)} />;
    },
  };
}

export function roastTarget(roast: Roast, d: StoryData): ShareTarget {
  return {
    id: `roast:${roast.id}`,
    title: "Roast my Instagram",
    bg: roastBg(roast),
    slug: `roast-${roast.tone}`,
    year: d.year,
    duration: Math.max(6, Math.min(12, 4.5 + roast.line.length / 22)),
    prefs: d.prefs,
    render: (prefs) => <RoastSlide d={withPrefs(d, prefs)} roast={roast} />,
  };
}

export const fileName = (t: ShareTarget, ext: string) => `scrollback-${t.year}-${t.slug}.${ext}`;
