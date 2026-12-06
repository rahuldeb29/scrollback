import type { DateRange } from "../types";

export const DAY_MS = 86_400_000;
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Local calendar-year range [Jan 1, Jan 1 next year). */
export function yearRange(year: number): DateRange {
  return { start: new Date(year, 0, 1).getTime(), end: new Date(year + 1, 0, 1).getTime() };
}

/** Local YYYY-MM-DD key. */
export function dayKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function keyToDate(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Next local day key (DST-safe). */
export function nextDayKey(key: string): string {
  const d = keyToDate(key);
  d.setDate(d.getDate() + 1);
  return dayKey(d.getTime());
}

export interface Streak {
  days: number;
  start: string;
  end: string;
}

/** Longest run of consecutive local days in a set of day keys. */
export function longestStreak(keys: Iterable<string>): Streak | null {
  const sorted = [...new Set(keys)].sort();
  if (!sorted.length) return null;
  let best: Streak = { days: 1, start: sorted[0], end: sorted[0] };
  let cur: Streak = { ...best };
  for (let i = 1; i < sorted.length; i++) {
    if (nextDayKey(sorted[i - 1]) === sorted[i]) {
      cur.days++;
      cur.end = sorted[i];
    } else cur = { days: 1, start: sorted[i], end: sorted[i] };
    if (cur.days > best.days) best = { ...cur };
  }
  return best;
}

export function formatDayKey(key: string, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }): string {
  return keyToDate(key).toLocaleDateString("en-US", opts);
}

export function formatHour(h: number): string {
  const suffix = h < 12 ? "AM" : "PM";
  const hr = h % 12 === 0 ? 12 : h % 12;
  return `${hr} ${suffix}`;
}

/** Number of whole days the range covers, clipped to `now` (for an unfinished year). */
export function elapsedDays(range: DateRange, now: number): number {
  const end = Math.min(range.end, Math.max(range.start, now));
  return Math.max(1, Math.round((end - range.start) / DAY_MS));
}
