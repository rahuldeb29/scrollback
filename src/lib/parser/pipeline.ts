/**
 * The archive pipeline: raw files → validated JSON → normalized archive.
 * Runs inside a Web Worker in the browser (see `workers/archive.worker.ts`)
 * and directly in unit tests.
 */
import type { Conversation, FileKind, FileReport, ImportSource, NormalizedArchive, OwnerIdentity } from "../types";
import {
  classify,
  extractCollections,
  extractComments,
  extractLikes,
  extractPersonalInfo,
  extractPublished,
  extractRelations,
  extractSaved,
  extractThread,
  extractTimestamps,
  extractViews,
} from "./adapters";
import { ArchiveError, extractImageEntry, isZip, scanZip, safePath, type ExtractedEntry } from "./zip";

export type StageId = "unpack" | "likes" | "night" | "timestamps" | "social" | "bestie" | "reels" | "meme" | "faces" | "ready";

export interface PipelineEvent {
  stage: StageId;
  /** 0..1 overall progress when measurable. */
  progress: number | null;
  filesProcessed: number;
  filesTotal: number | null;
}

export interface InputFile {
  name: string;
  bytes: Uint8Array;
}

const decoder = new TextDecoder("utf-8");

export function emptyArchive(source: ImportSource): NormalizedArchive {
  return {
    version: 1,
    source,
    importedAt: 0,
    owner: { username: null, name: null, messageName: null, candidates: [], ambiguous: false },
    likes: [],
    comments: [],
    saved: [],
    collections: [],
    videosWatched: [],
    postsViewed: [],
    followers: [],
    following: [],
    published: [],
    conversations: [],
    searches: [],
    storyInteractions: [],
    files: [],
    warnings: [],
    present: {},
  };
}

const STAGE_FOR_KIND: Partial<Record<FileKind, StageId>> = {
  likes: "likes",
  comment_likes: "likes",
  story_likes: "likes",
  comments: "likes",
  saved: "night",
  collections: "night",
  posts: "night",
  stories: "night",
  videos_watched: "reels",
  posts_viewed: "reels",
  reels: "reels",
  followers: "social",
  following: "social",
  messages: "bestie",
};

export function processFiles(
  inputs: InputFile[],
  source: ImportSource,
  emit: (e: PipelineEvent) => void = () => {},
  isCancelled: () => boolean = () => false,
): NormalizedArchive {
  // 1. Unpack: gather JSON entries from ZIPs and loose JSON files.
  const entries: ExtractedEntry[] = [];
  let htmlCount = 0;
  let sawZip = false;
  const totalBytes = inputs.reduce((s, f) => s + f.bytes.length, 0) || 1;
  let doneBytes = 0;
  const warnings: string[] = [];
  const zips: Uint8Array[] = [];

  for (const input of inputs) {
    const lower = input.name.toLowerCase();
    if (isZip(input.bytes)) {
      sawZip = true;
      zips.push(input.bytes);
      const scan = scanZip(
        input.bytes,
        (f, n) => emit({ stage: "unpack", progress: ((doneBytes + f * input.bytes.length) / totalBytes) * 0.45, filesProcessed: entries.length + n, filesTotal: null }),
        isCancelled,
      );
      entries.push(...scan.json);
      htmlCount += scan.htmlCount;
      if (scan.skippedUnsafe.length) warnings.push(`${scan.skippedUnsafe.length} file(s) with unsafe paths were ignored.`);
    } else if (lower.endsWith(".json")) {
      const path = safePath(input.name);
      if (path) entries.push({ path, bytes: input.bytes });
    } else if (lower.endsWith(".html") || lower.endsWith(".htm")) {
      htmlCount++;
    } else {
      throw new ArchiveError("NOT_ZIP", `"${input.name}" isn't a ZIP or JSON file from an Instagram export.`);
    }
    doneBytes += input.bytes.length;
  }

  if (entries.length === 0) {
    if (htmlCount > 0) throw new ArchiveError("HTML_EXPORT", "This export is in HTML format. Scrollback needs the JSON format.");
    throw new ArchiveError(sawZip ? "NO_JSON" : "UNRECOGNIZED", "No JSON files were found. Make sure you chose JSON as the export format.");
  }

  // De-duplicate identical paths (multi-part exports can repeat files).
  const seen = new Set<string>();
  const unique = entries.filter((e) => {
    const key = `${e.path}:${e.bytes.length}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  // 2. Parse & classify each JSON file.
  const archive = emptyArchive(source);
  archive.warnings.push(...warnings);
  const threads = new Map<string, Conversation>();
  let personal: { username: string | null; name: string | null; photoUri: string | null } | null = null;
  const total = unique.length;

  unique.forEach((entry, index) => {
    if (isCancelled()) throw new ArchiveError("CANCELLED", "Cancelled.");
    let json: unknown;
    try {
      json = JSON.parse(decoder.decode(entry.bytes));
    } catch {
      archive.warnings.push(`Skipped malformed JSON: ${entry.path}`);
      archive.files.push({ path: entry.path, kind: "unknown", records: 0 });
      return;
    }
    const kind = classify(entry.path, json);
    let records = 0;
    switch (kind) {
      case "likes":
      case "comment_likes":
      case "story_likes": {
        const k = kind === "likes" ? "post" : kind === "comment_likes" ? "comment" : "story";
        const r = extractLikes(json, k);
        archive.likes.push(...r);
        records = r.length;
        break;
      }
      case "comments": {
        const r = extractComments(json, entry.path);
        archive.comments.push(...r);
        records = r.length;
        break;
      }
      case "saved": {
        const r = extractSaved(json);
        archive.saved.push(...r);
        records = r.length;
        break;
      }
      case "collections": {
        const r = extractCollections(json);
        archive.collections.push(...r);
        records = r.length;
        break;
      }
      case "videos_watched": {
        const r = extractViews(json);
        archive.videosWatched.push(...r);
        records = r.length;
        break;
      }
      case "posts_viewed": {
        const r = extractViews(json);
        archive.postsViewed.push(...r);
        records = r.length;
        break;
      }
      case "followers": {
        const r = extractRelations(json);
        archive.followers.push(...r);
        records = r.length;
        break;
      }
      case "following": {
        const r = extractRelations(json);
        archive.following.push(...r);
        records = r.length;
        break;
      }
      case "posts":
      case "stories":
      case "reels": {
        const k = kind === "posts" ? "post" : kind === "stories" ? "story" : "reel";
        const r = extractPublished(json, k);
        archive.published.push(...r);
        records = r.length;
        break;
      }
      case "messages": {
        const t = extractThread(json, entry.path);
        if (t) {
          const existing = threads.get(t.id);
          if (existing) {
            existing.messages.push(...t.messages);
            for (const p of t.participants) if (!existing.participants.includes(p)) existing.participants.push(p);
            existing.isGroup = existing.participants.length > 2;
          } else threads.set(t.id, t);
          records = t.messages.length;
        }
        break;
      }
      case "personal_info":
        personal = extractPersonalInfo(json);
        records = personal.username || personal.name ? 1 : 0;
        break;
      case "searches": {
        const r = extractTimestamps(json);
        archive.searches.push(...r);
        records = r.length;
        break;
      }
      case "story_interactions": {
        const r = extractTimestamps(json);
        archive.storyInteractions.push(...r);
        records = r.length;
        break;
      }
      default:
        break;
    }
    if (kind !== "unknown") archive.present[kind] = true;
    archive.files.push({ path: entry.path, kind, records } satisfies FileReport);
    emit({ stage: STAGE_FOR_KIND[kind] ?? "timestamps", progress: 0.45 + ((index + 1) / total) * 0.5, filesProcessed: index + 1, filesTotal: total });
  });

  const recognized = archive.files.filter((f) => f.kind !== "unknown").length;
  if (recognized === 0) {
    if (htmlCount > 0) throw new ArchiveError("HTML_EXPORT", "This export is in HTML format. Scrollback needs the JSON format.");
    throw new ArchiveError("UNRECOGNIZED", "We couldn't find any Instagram data in these files. Is this an Instagram JSON export?");
  }

  // 3. Clean up: de-duplicate, sort, resolve owner.
  emit({ stage: "meme", progress: 0.97, filesProcessed: total, filesTotal: total });
  archive.likes = dedupe(archive.likes, (r) => `${r.ts}|${r.creator}|${r.kind}|${r.href ?? ""}`);
  archive.comments = dedupe(archive.comments, (r) => `${r.ts}|${r.mediaOwner}|${r.kind}`);
  archive.saved = dedupe(archive.saved, (r) => `${r.ts}|${r.creator}`);
  archive.videosWatched = dedupe(archive.videosWatched, (r) => `${r.ts}|${r.creator}`);
  archive.postsViewed = dedupe(archive.postsViewed, (r) => `${r.ts}|${r.creator}`);
  archive.followers = dedupe(archive.followers, (r) => r.username);
  archive.following = dedupe(archive.following, (r) => r.username);
  archive.published = dedupe(archive.published, (r) => `${r.ts}|${r.kind}`);
  archive.searches = [...new Set(archive.searches)];
  archive.storyInteractions = [...new Set(archive.storyInteractions)];
  for (const t of threads.values()) {
    t.messages = dedupe(t.messages, (m) => `${m.ts}|${m.sender}|${m.wordCount}|${m.isShare}|${m.photos}`).sort((a, b) => a.ts - b.ts);
  }
  archive.conversations = [...threads.values()].filter((t) => t.messages.length > 0);
  archive.owner = resolveOwner(archive.conversations, personal);
  // The owner's own profile photo, when the export includes it. Read straight from the ZIP, never fetched.
  archive.ownerPhoto = null;
  emit({ stage: "faces", progress: 0.99, filesProcessed: total, filesTotal: total });
  // `personal` is assigned inside the forEach callback, which TypeScript can't see.
  const photoUri = (personal as { photoUri: string | null } | null)?.photoUri;
  if (photoUri) {
    for (const z of zips) {
      const img = extractImageEntry(z, photoUri);
      if (img) {
        archive.ownerPhoto = img;
        break;
      }
    }
  }
  archive.importedAt = Date.now();
  emit({ stage: "ready", progress: 1, filesProcessed: total, filesTotal: total });
  return archive;
}

function dedupe<T>(list: T[], key: (t: T) => string): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of list) {
    const k = key(item);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(item);
  }
  return out;
}

/**
 * The export never says which DM participant is the account owner, so it is
 * inferred: the owner is a participant of every thread. If the personal
 * information file gives a name that matches a participant, use it.
 */
export function resolveOwner(
  conversations: Conversation[],
  personal: { username: string | null; name: string | null } | null,
): OwnerIdentity {
  const owner: OwnerIdentity = {
    username: personal?.username ?? null,
    name: personal?.name ?? null,
    messageName: null,
    candidates: [],
    ambiguous: false,
  };
  if (conversations.length === 0) return owner;
  const counts = new Map<string, number>();
  for (const c of conversations) for (const p of new Set(c.participants)) counts.set(p, (counts.get(p) ?? 0) + 1);
  if (owner.name && counts.has(owner.name)) {
    owner.messageName = owner.name;
    return owner;
  }
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const [top, second] = ranked;
  if (top && top[1] === conversations.length && (!second || second[1] < top[1])) {
    owner.messageName = top[0];
    return owner;
  }
  owner.ambiguous = true;
  owner.candidates = ranked.slice(0, 8).map(([n]) => n);
  return owner;
}
