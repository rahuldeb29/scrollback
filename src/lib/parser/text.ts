/**
 * Text helpers: Meta mojibake repair, emoji grapheme extraction,
 * word tokenisation and timestamp normalisation.
 */

const utf8 = typeof TextDecoder !== "undefined" ? new TextDecoder("utf-8", { fatal: true }) : null;

/**
 * Instagram JSON exports encode UTF-8 bytes as individual \u00XX escapes
 * ("ðŸ˜­" instead of "😭"). If every code unit is <= 0xFF and at least one is
 * >= 0x80, re-interpret the string as UTF-8 bytes. Strings that are not valid
 * UTF-8 in that interpretation are returned unchanged.
 */
export function fixMojibake(input: string): string {
  if (!input || !utf8) return input;
  let high = false;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    if (c > 0xff) return input;
    if (c >= 0x80) high = true;
  }
  if (!high) return input;
  const bytes = new Uint8Array(input.length);
  for (let i = 0; i < input.length; i++) bytes[i] = input.charCodeAt(i);
  try {
    return utf8.decode(bytes);
  } catch {
    return input;
  }
}

export function str(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const fixed = fixMojibake(value).trim();
  return fixed.length ? fixed : null;
}

/** Seconds, milliseconds, numeric strings or ISO dates → epoch ms. Rejects implausible values. */
export function normalizeTimestamp(value: unknown): number | null {
  let n: number | null = null;
  if (typeof value === "number" && Number.isFinite(value)) n = value;
  else if (typeof value === "string" && value.trim()) {
    if (/^\d+(\.\d+)?$/.test(value.trim())) n = Number(value);
    else {
      const parsed = Date.parse(value);
      n = Number.isNaN(parsed) ? null : parsed;
      if (n !== null) return plausible(n) ? n : null;
    }
  }
  if (n === null || n <= 0) return null;
  // < 1e11 → seconds (covers dates up to year 5138); otherwise milliseconds.
  const ms = n < 1e11 ? Math.round(n * 1000) : Math.round(n);
  return plausible(ms) ? ms : null;
}

const MIN_TS = Date.UTC(2010, 0, 1);
const MAX_TS = Date.UTC(2100, 0, 1);
function plausible(ms: number): boolean {
  return ms >= MIN_TS && ms < MAX_TS;
}

const segmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter("en", { granularity: "grapheme" })
    : null;

const PICTO = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;

/** Extract emoji grapheme clusters (keeps ZWJ sequences and skin tones intact). */
export function extractEmojis(text: string): string[] {
  if (!text || !PICTO.test(text)) return [];
  const out: string[] = [];
  if (segmenter) {
    for (const { segment } of segmenter.segment(text)) {
      if (PICTO.test(segment)) out.push(normalizeEmoji(segment));
    }
  } else {
    for (const ch of Array.from(text)) if (PICTO.test(ch)) out.push(normalizeEmoji(ch));
  }
  return out;
}

/** Drop variation selectors so "❤️" and "❤" count as the same emoji. */
export function normalizeEmoji(e: string): string {
  return e.replace(/️/g, "");
}

const STOPWORDS = new Set(
  (
    "a an the and or but if so to of in on at for with from by is are was were be been am i me my mine you your yours he she it we they them his her its our their this that these those " +
    "do does did done have has had not no yes ok okay just like u ur im i'm it's its dont don't can can't cant will would should could what when where who why how all any some " +
    "there here then than too very also get got go going gonna wanna about up out into over again more most much one two lol haha hahaha hmm yeah ya oh ah na hai ki ka ke ko se " +
    "message messages sent attachment reacted liked"
  ).split(/\s+/),
);

const WORD = /[\p{L}\p{N}][\p{L}\p{N}'’]*/gu;

export function tokenize(text: string): { count: number; tokens: string[] } {
  const words = text.match(WORD) ?? [];
  const tokens: string[] = [];
  for (const w of words) {
    const lw = w.toLowerCase().replace(/’/g, "'");
    if (lw.length < 3 || lw.length > 24 || STOPWORDS.has(lw) || /^\d+$/.test(lw)) continue;
    tokens.push(lw);
  }
  return { count: words.length, tokens };
}

/** Automatic notices Instagram writes into message `content` that are not things the user typed. */
const SYSTEM_PATTERNS = [
  /sent an attachment\.?$/i,
  /^liked a message$/i,
  /^reacted .{1,16} to your message/i,
  /^.{0,80} wasn't notified about this message/i,
  /^you sent an attachment/i,
  /^.{0,60} started a (video|audio) (call|chat)/i,
  /^(video|audio) (call|chat) ended/i,
  /^missed (a )?(video|audio) (call|chat)/i,
  /^.{0,60} changed the group (name|photo)/i,
  /^.{0,60} (added|removed|left) .{0,80}(group|conversation)/i,
  /^this message has been unsent|unsent a message/i,
];

export function isSystemText(text: string): boolean {
  return SYSTEM_PATTERNS.some((re) => re.test(text));
}

/** Username from an instagram.com URL, if present. */
export function usernameFromHref(href: string | null | undefined): string | null {
  if (!href) return null;
  const m = /instagram\.com\/(?:_u\/)?([A-Za-z0-9._]{1,30})\/?(?:$|\?)/.exec(href);
  if (!m) return null;
  const u = m[1].toLowerCase();
  if (["p", "reel", "reels", "stories", "explore", "tv"].includes(u)) return null;
  return u;
}

export function isReelUrl(href: string | null | undefined): boolean {
  return !!href && /instagram\.com\/(?:[A-Za-z0-9._]+\/)?reels?\//i.test(href);
}
