"use client";
import { useMemo } from "react";
import { usePersonality, useStats, useApp } from "./store";
import type { StoryData } from "./story";

export function useStoryData(): StoryData | null {
  const app = useApp();
  const stats = useStats();
  const personality = usePersonality();
  return useMemo(() => {
    if (!stats || !app.archive) return null;
    return {
      stats,
      personality,
      demo: app.archive.source === "demo",
      name: app.share.displayName.trim(),
      year: stats.year ?? new Date(stats.range.start).getFullYear(),
      prefs: app.share,
      ownerUsername: app.archive.owner.username,
    };
  }, [stats, personality, app.archive, app.share]);
}
