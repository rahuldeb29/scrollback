/**
 * Instagram username normalisation. Usernames are 1–30 characters of letters,
 * digits, periods and underscores, case-insensitive. A display name is never
 * treated as a username.
 */
const USERNAME = /^(?!.*\.\.)(?!\.)(?!.*\.$)[a-z0-9._]{1,30}$/;

export function normalizeUsername(input: string | null | undefined): string | null {
  if (!input) return null;
  let s = input.trim();
  // Profile URLs: https://www.instagram.com/<user>/ (optionally with query/hash).
  const url = /^(?:https?:\/\/)?(?:www\.|m\.)?instagram\.com\/([^/?#]+)/i.exec(s);
  if (url) s = url[1];
  s = s.replace(/^@+/, "").trim().toLowerCase();
  if (["p", "reel", "reels", "stories", "explore", "accounts", "tv"].includes(s)) return null;
  return USERNAME.test(s) ? s : null;
}

export const isValidUsername = (s: string) => USERNAME.test(s);

export function profileUrl(username: string | null): string | null {
  return username ? `https://www.instagram.com/${username}/` : null;
}

/** Deduplicate a list of raw usernames, keeping the first-seen order. */
export function uniqueUsernames(list: (string | null | undefined)[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of list) {
    const u = normalizeUsername(raw);
    if (u && !seen.has(u)) {
      seen.add(u);
      out.push(u);
    }
  }
  return out;
}
