/**
 * Normalized data model. Everything an Instagram export can contain is mapped
 * into these shapes by the adapters in `lib/parser`. Timestamps are always
 * epoch milliseconds (UTC); local-time bucketing happens in analytics.
 */

export type ImportSource = "upload" | "drive" | "demo";

export interface LikeRecord {
  ts: number;
  creator: string | null;
  kind: "post" | "comment" | "story";
  href?: string;
}

export interface CommentRecord {
  ts: number;
  mediaOwner: string | null;
  kind: "post" | "reel";
}

export interface SavedRecord {
  ts: number;
  creator: string | null;
}

export interface CollectionRecord {
  name: string;
  ts: number | null;
}

export interface ViewRecord {
  ts: number;
  creator: string | null;
  /** True only when the record itself proves this was a reel (e.g. a /reel/ URL). */
  isReel: boolean;
}

export interface RelationRecord {
  username: string;
  ts: number | null;
}

export interface PublishedRecord {
  ts: number;
  kind: "post" | "story" | "reel";
  mediaCount: number;
}

export interface Reaction {
  emoji: string;
  actor: string;
}

export interface MessageRecord {
  ts: number;
  sender: string;
  /** Number of word tokens in the text (system notices excluded). */
  wordCount: number;
  /** Lower-cased word tokens without stopwords; used for "most used words". */
  tokens: string[];
  /** Emoji grapheme clusters in the text. */
  emojis: string[];
  photos: number;
  videos: number;
  audio: number;
  isShare: boolean;
  /** Share whose link identifies it as a reel. */
  isReelShare: boolean;
  shareOwner: string | null;
  reactions: Reaction[];
  isCall: boolean;
  callSeconds: number | null;
}

export interface Conversation {
  id: string;
  title: string;
  participants: string[];
  isGroup: boolean;
  messages: MessageRecord[];
}

export interface OwnerIdentity {
  username: string | null;
  name: string | null;
  /** Display name used as `sender_name` in DMs, once resolved. */
  messageName: string | null;
  /** Candidates when the owner could not be determined automatically. */
  candidates: string[];
  ambiguous: boolean;
}

export type FileKind =
  | "likes"
  | "comment_likes"
  | "story_likes"
  | "comments"
  | "saved"
  | "collections"
  | "videos_watched"
  | "posts_viewed"
  | "followers"
  | "following"
  | "posts"
  | "stories"
  | "reels"
  | "messages"
  | "personal_info"
  | "searches"
  | "story_interactions"
  | "unknown";

export interface FileReport {
  path: string;
  kind: FileKind;
  records: number;
}

export interface NormalizedArchive {
  version: 1;
  source: ImportSource;
  importedAt: number;
  owner: OwnerIdentity;
  likes: LikeRecord[];
  comments: CommentRecord[];
  saved: SavedRecord[];
  collections: CollectionRecord[];
  videosWatched: ViewRecord[];
  postsViewed: ViewRecord[];
  followers: RelationRecord[];
  following: RelationRecord[];
  published: PublishedRecord[];
  conversations: Conversation[];
  searches: number[];
  storyInteractions: number[];
  files: FileReport[];
  warnings: string[];
  /** The owner's own profile photo, if the export contained it (never anyone else's). */
  ownerPhoto?: { type: string; data: Uint8Array } | null;
  /** Kinds of information that were found at all (vs. missing from the export). */
  present: Partial<Record<FileKind, boolean>>;
}

// ───────────────────────────── Metrics ─────────────────────────────

export type MetricStatus = "recorded" | "calculated" | "estimated" | "partial" | "unavailable";

export interface DateRange {
  start: number;
  end: number;
}

export interface Metric<T> {
  value: T | null;
  status: MetricStatus;
  /** Which export files the value comes from. */
  source: string;
  /** Range the value covers (may be narrower than the selected year). */
  range: DateRange | null;
  /** Human-readable calculation method. */
  method: string;
  /** Coverage limitations, if any. */
  note?: string;
}

export interface Ranked {
  name: string;
  count: number;
}
