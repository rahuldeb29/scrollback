/**
 * Schema adapters. Instagram has shipped several JSON layouts over the years:
 *
 *  A. "string_list_data" entries:  { title, string_list_data: [{ href, value, timestamp }] }
 *  B. "string_map_data" entries:   { title?, string_map_data: { Label: { value, href, timestamp } } }
 *  C. "label_values" entries (2024+): { timestamp, label_values: [{ label, value, href } | { title, dict: [...] }] }
 *  D. Media lists:                 { media: [{ uri, creation_timestamp, title }] } / { uri, creation_timestamp }
 *  E. Message threads:             { participants: [{ name }], messages: [{ sender_name, timestamp_ms, ... }] }
 *
 * Wrapping keys also differ (`likes_media_likes`, `relationships_following`,
 * top-level arrays, ...). The adapters below walk the parsed JSON looking for
 * these *shapes* rather than relying on exact key names, and the classifier
 * uses both the file path and the content to decide what a file contains.
 */
import type {
  CommentRecord,
  Conversation,
  FileKind,
  LikeRecord,
  MessageRecord,
  PublishedRecord,
  RelationRecord,
  SavedRecord,
  ViewRecord,
  CollectionRecord,
} from "../types";
import {
  extractEmojis,
  fixMojibake,
  isReelUrl,
  isSystemText,
  normalizeTimestamp,
  str,
  tokenize,
  usernameFromHref,
  normalizeEmoji,
} from "./text";

type Json = unknown;
type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

/** A flattened view of any entry format: lower-cased label → value/href/timestamp. */
export interface FlatEntry {
  title: string | null;
  fields: Map<string, { value: string | null; href: string | null; ts: number | null }>;
  ts: number | null;
  href: string | null;
  value: string | null;
}

const MAX_DEPTH = 8;

/** Find every object in the tree that looks like an export "entry". */
export function collectEntries(root: Json): FlatEntry[] {
  const out: FlatEntry[] = [];
  const visit = (node: Json, depth: number) => {
    if (depth > MAX_DEPTH || node === null || typeof node !== "object") return;
    if (Array.isArray(node)) {
      for (const child of node) visit(child, depth + 1);
      return;
    }
    const obj = node as Obj;
    if ("string_list_data" in obj || "string_map_data" in obj || "label_values" in obj) {
      const e = flatten(obj);
      if (e) out.push(e);
      return;
    }
    for (const key of Object.keys(obj)) visit(obj[key], depth + 1);
  };
  visit(root, 0);
  return out;
}

function flatten(node: Obj): FlatEntry | null {
  const entry: FlatEntry = { title: str(node.title), fields: new Map(), ts: null, href: null, value: null };
  const sld = node.string_list_data;
  if (Array.isArray(sld)) {
    for (const item of sld) {
      if (!isObj(item)) continue;
      const ts = normalizeTimestamp(item.timestamp);
      entry.ts ??= ts;
      entry.href ??= str(item.href);
      entry.value ??= str(item.value);
    }
  }
  const smd = node.string_map_data;
  if (isObj(smd)) {
    for (const [label, raw] of Object.entries(smd)) {
      if (!isObj(raw)) continue;
      const f = { value: str(raw.value), href: str(raw.href), ts: normalizeTimestamp(raw.timestamp) };
      entry.fields.set(fixMojibake(label).toLowerCase(), f);
      entry.ts ??= f.ts;
      entry.href ??= f.href;
    }
  }
  const lv = node.label_values;
  if (Array.isArray(lv)) flattenLabelValues(lv, entry, 0);
  entry.ts ??= normalizeTimestamp(node.timestamp) ?? normalizeTimestamp(node.creation_timestamp);
  return entry;
}

function flattenLabelValues(list: unknown[], entry: FlatEntry, depth: number) {
  if (depth > 4) return;
  for (const item of list) {
    if (!isObj(item)) continue;
    const label = str(item.label) ?? str(item.title);
    if (label) {
      const key = label.toLowerCase();
      if (!entry.fields.has(key)) {
        entry.fields.set(key, {
          value: str(item.value),
          href: str(item.href),
          ts: normalizeTimestamp(item.timestamp_value ?? item.timestamp),
        });
      }
      if (key === "url") entry.href ??= str(item.href) ?? str(item.value);
    }
    if (Array.isArray(item.dict)) flattenLabelValues(item.dict, entry, depth + 1);
    if (isObj(item.dict)) flattenLabelValues([item.dict], entry, depth + 1);
  }
}

function field(e: FlatEntry, ...labels: string[]): string | null {
  for (const l of labels) {
    const f = e.fields.get(l);
    if (f?.value) return f.value;
  }
  return null;
}

function fieldTs(e: FlatEntry, ...labels: string[]): number | null {
  for (const l of labels) {
    const f = e.fields.get(l);
    if (f?.ts) return f.ts;
  }
  return null;
}

const handle = (s: string | null): string | null => {
  if (!s) return null;
  const t = s.replace(/^@/, "").trim().toLowerCase();
  return /^[a-z0-9._]{1,30}$/.test(t) ? t : null;
};

/** Resolve the account an entry refers to (creator / media owner / author). */
function entryAccount(e: FlatEntry): string | null {
  return (
    handle(field(e, "username", "author", "owner", "media owner", "account", "creator")) ??
    handle(e.title) ??
    usernameFromHref(e.href) ??
    handle(e.value)
  );
}

// ───────────────────────────── Classifier ─────────────────────────────

export function classify(path: string, json: Json): FileKind {
  const p = path.toLowerCase().replace(/\\/g, "/");
  const base = p.split("/").pop() ?? "";
  const keys = isObj(json) ? Object.keys(json) : [];
  const has = (k: string) => keys.includes(k);

  if (/\/(inbox|e2ee_cutover|messages)\/[^/]+\/message_\d+\.json$/.test(p) || (isObj(json) && Array.isArray(json.participants) && Array.isArray(json.messages))) {
    if (p.includes("message_requests")) return "unknown";
    return "messages";
  }
  if (base === "liked_posts.json" || has("likes_media_likes")) return "likes";
  if (base === "liked_comments.json" || has("likes_comment_likes")) return "comment_likes";
  if (base === "story_likes.json" || has("story_activities_story_likes")) return "story_likes";
  if (/^(post_comments(_\d+)?|reels_comments|comments)\.json$/.test(base) || has("comments_reels_comments") || has("comments_media_comments")) return "comments";
  if (base === "saved_posts.json" || has("saved_saved_media")) return "saved";
  if (base === "saved_collections.json" || has("saved_saved_collections")) return "collections";
  if (base === "videos_watched.json" || has("impressions_history_videos_watched")) return "videos_watched";
  if (base === "posts_viewed.json" || has("impressions_history_posts_seen")) return "posts_viewed";
  if (/^followers(_\d+)?\.json$/.test(base) || has("relationships_followers")) return "followers";
  if (base === "following.json" || has("relationships_following")) return "following";
  if (/^posts(_\d+)?\.json$/.test(base) && p.includes("content")) return "posts";
  if (base === "stories.json" || has("ib_stories")) return "stories";
  if ((base === "reels.json" && p.includes("content")) || has("ig_reels_media")) return "reels";
  if (base === "personal_information.json" || has("profile_user")) return "personal_info";
  if (/^(account_searches|word_or_phrase_searches|profile_searches|keyword_searches|tag_searches)\.json$/.test(base) || has("searches_user") || has("searches_keyword")) return "searches";
  if (p.includes("story_interactions") || p.includes("story_sticker_interactions")) return "story_interactions";
  if (/^posts(_\d+)?\.json$/.test(base)) return "posts";
  return "unknown";
}

// ───────────────────────────── Extractors ─────────────────────────────

export function extractLikes(json: Json, kind: LikeRecord["kind"]): LikeRecord[] {
  const out: LikeRecord[] = [];
  for (const e of collectEntries(json)) {
    const ts = e.ts ?? fieldTs(e, "time", "timestamp");
    if (!ts) continue;
    out.push({ ts, creator: entryAccount(e), kind, href: e.href ?? undefined });
  }
  return out;
}

export function extractComments(json: Json, path: string): CommentRecord[] {
  const kind: CommentRecord["kind"] = /reel/i.test(path) ? "reel" : "post";
  const out: CommentRecord[] = [];
  for (const e of collectEntries(json)) {
    const ts = fieldTs(e, "time", "timestamp") ?? e.ts;
    if (!ts) continue;
    out.push({ ts, mediaOwner: handle(field(e, "media owner", "owner")) ?? null, kind });
  }
  return out;
}

export function extractSaved(json: Json): SavedRecord[] {
  const out: SavedRecord[] = [];
  for (const e of collectEntries(json)) {
    const ts = fieldTs(e, "saved on", "time") ?? e.ts;
    if (!ts) continue;
    out.push({ ts, creator: entryAccount(e) });
  }
  return out;
}

export function extractCollections(json: Json): CollectionRecord[] {
  const out: CollectionRecord[] = [];
  for (const e of collectEntries(json)) {
    const name = field(e, "name");
    if (!name) continue; // items inside a collection have no "name"
    out.push({ name, ts: fieldTs(e, "creation time", "added time") ?? e.ts });
  }
  return out;
}

export function extractViews(json: Json): ViewRecord[] {
  const out: ViewRecord[] = [];
  for (const e of collectEntries(json)) {
    const ts = fieldTs(e, "time") ?? e.ts;
    if (!ts) continue;
    out.push({ ts, creator: entryAccount(e), isReel: isReelUrl(e.href) });
  }
  return out;
}

export function extractRelations(json: Json): RelationRecord[] {
  const out: RelationRecord[] = [];
  for (const e of collectEntries(json)) {
    const username = handle(e.value) ?? handle(e.title) ?? usernameFromHref(e.href);
    if (!username) continue;
    out.push({ username, ts: e.ts });
  }
  return out;
}

export function extractPublished(json: Json, kind: PublishedRecord["kind"]): PublishedRecord[] {
  const out: PublishedRecord[] = [];
  const visit = (node: Json, depth: number) => {
    if (depth > MAX_DEPTH || node === null || typeof node !== "object") return;
    if (Array.isArray(node)) {
      for (const c of node) visit(c, depth + 1);
      return;
    }
    const obj = node as Obj;
    if (Array.isArray(obj.media) && obj.media.length) {
      const first = obj.media.find(isObj) as Obj | undefined;
      const ts = normalizeTimestamp(obj.creation_timestamp) ?? (first ? normalizeTimestamp(first.creation_timestamp) : null);
      if (ts) out.push({ ts, kind, mediaCount: obj.media.length });
      return;
    }
    if (typeof obj.uri === "string" && "creation_timestamp" in obj) {
      const ts = normalizeTimestamp(obj.creation_timestamp);
      if (ts) out.push({ ts, kind, mediaCount: 1 });
      return;
    }
    for (const k of Object.keys(obj)) visit(obj[k], depth + 1);
  };
  visit(json, 0);
  return out;
}

export function extractPersonalInfo(json: Json): { username: string | null; name: string | null; photoUri: string | null } {
  const entries = collectEntries(json);
  const photoUri = findProfilePhotoUri(json);
  for (const e of entries) {
    const username = handle(field(e, "username"));
    const name = field(e, "name");
    if (username || name) return { username, name, photoUri };
  }
  return { username: null, name: null, photoUri };
}

/**
 * The account owner's own profile photo is referenced from personal_information.json as
 * `profile_user[0].media_map_data["Profile Photo"].uri` (a path inside the export).
 */
export function findProfilePhotoUri(json: Json): string | null {
  const users = isObj(json) && Array.isArray(json.profile_user) ? json.profile_user : [];
  for (const u of users) {
    const map = isObj(u) && isObj(u.media_map_data) ? u.media_map_data : null;
    if (!map) continue;
    for (const [k, v] of Object.entries(map)) {
      if (!/photo|picture/i.test(k) || !isObj(v) || typeof v.uri !== "string") continue;
      const uri = v.uri.trim();
      if (/^https?:/i.test(uri)) continue; // only files inside the archive
      if (/\.(jpe?g|png|webp)$/i.test(uri)) return uri;
    }
  }
  return null;
}

export function extractTimestamps(json: Json): number[] {
  return collectEntries(json)
    .map((e) => e.ts ?? fieldTs(e, "time"))
    .filter((t): t is number => t !== null);
}

/** Parse one message_N.json file. Returns null if the shape is not a thread. */
export function extractThread(json: Json, path: string): Conversation | null {
  if (!isObj(json) || !Array.isArray(json.messages)) return null;
  const participants = Array.isArray(json.participants)
    ? json.participants.map((p) => (isObj(p) ? str(p.name) : null)).filter((n): n is string => !!n)
    : [];
  const folder = path.replace(/\\/g, "/").split("/").slice(-2, -1)[0] ?? path;
  const threadPath = str(json.thread_path) ?? folder;
  const id = threadPath.replace(/^inbox\//, "");
  const messages: MessageRecord[] = [];
  for (const raw of json.messages) {
    const m = parseMessage(raw);
    if (m) messages.push(m);
  }
  return {
    id,
    title: str(json.title) ?? participants.join(", "),
    participants,
    isGroup: participants.length > 2,
    messages,
  };
}

function parseMessage(raw: unknown): MessageRecord | null {
  if (!isObj(raw)) return null;
  const ts = normalizeTimestamp(raw.timestamp_ms ?? raw.timestamp);
  const sender = str(raw.sender_name);
  if (!ts || !sender) return null;
  const content = str(raw.content) ?? "";
  const share = isObj(raw.share) ? raw.share : null;
  const link = share ? str(share.link) : null;
  const system = content ? isSystemText(content) : false;
  const text = system ? "" : content;
  const { count, tokens } = text ? tokenize(text) : { count: 0, tokens: [] };
  const reactions = Array.isArray(raw.reactions)
    ? raw.reactions
        .map((r) => (isObj(r) ? { emoji: normalizeEmoji(str(r.reaction) ?? ""), actor: str(r.actor) ?? "" } : null))
        .filter((r): r is { emoji: string; actor: string } => !!r && !!r.emoji)
    : [];
  const len = (v: unknown) => (Array.isArray(v) ? v.length : 0);
  const callSeconds = typeof raw.call_duration === "number" ? raw.call_duration : null;
  return {
    ts,
    sender,
    wordCount: count,
    tokens,
    emojis: text ? extractEmojis(text) : [],
    photos: len(raw.photos),
    videos: len(raw.videos),
    audio: len(raw.audio_files),
    isShare: !!share,
    isReelShare: !!link && isReelUrl(link),
    shareOwner: share ? handle(str(share.original_content_owner)) : null,
    reactions,
    isCall: callSeconds !== null || raw.type === "Call",
    callSeconds,
  };
}
