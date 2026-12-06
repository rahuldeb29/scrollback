/**
 * Story timing shared by the live viewer and the export engine, so an exported
 * animation always contains the whole reveal the viewer showed.
 */

/** Seconds until each slide's main reveal has finished (its "resting state"). */
export const REVEAL: Partial<Record<string, number>> = {
  intro: 5.2,
  rewind: 2.2,
  time: 4.6,
  likes: 3.6,
  reels: 4.4,
  creators: 5.4,
  favourite: 3.2,
  bestie: 4.8,
  top5: 2.4,
  emoji: 3,
  afterhours: 3.8,
  activity: 4.2,
  collector: 2.4,
  maincharacter: 2.6,
  social: 2.4,
  dealer: 2.6,
  yapper: 2.6,
  meme: 7.2,
  archetype: 2.6,
  recap: 3.4,
  outro: 2,
};
export const DEFAULT_REVEAL = 2.4;

/**
 * Length of an exported animation: the full reveal plus a resting state long
 * enough to read the final numbers. Clamped to 6–15 s.
 */
export function exportDuration(id: string): number {
  const reveal = REVEAL[id] ?? DEFAULT_REVEAL;
  return Math.min(15, Math.max(6, reveal + 3.6));
}
