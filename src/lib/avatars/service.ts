"use client";
/**
 * ProfileRegistry + ProfileAvatarService: the single place every component asks
 * "what does this Instagram account look like?". The same account always gets the
 * same record, so a creator who is your favourite, most-viewed and most-interacted
 * shows one identical photo everywhere: story slides, dashboard, PNGs and videos.
 *
 * Resolution order (first hit wins):
 *   1. archive   – the owner's own profile photo, read from their export ZIP
 *   2. provider  – configured, authorised server-side providers (currently Meta's
 *                  Business Discovery API: public professional accounts only),
 *                  through /api/avatar, and only after the user opts in
 *   3. user      – a photo the user picked themselves for that account (local only)
 *   4. fallback  – a deterministic generative avatar (components/graphics/portrait)
 *
 * Identity: usernames only come from structured export fields, or from a username
 * the user explicitly links to a DM participant. Display names are never treated
 * as usernames, so nobody gets someone else's photo through a name match.
 *
 * Everything lives in memory for this tab. Images are re-encoded same-origin data
 * URLs, so they never expire mid-session and never taint an export canvas.
 */
import { useEffect, useRef, useSyncExternalStore } from "react";
import { bytesToBlob, toAvatarDataUrl } from "./image";
import { normalizeUsername, profileUrl } from "./username";

export type AvatarSource = "archive" | "meta" | "user" | "fallback";
export type ResolutionStatus =
  | "pending" // queued for an authorised lookup
  | "resolving" // request in flight
  | "resolved" // real photo available
  | "unavailable" // looked up; provider has no photo (personal/private/deleted/not found)
  | "unidentified" // no verified username (e.g. a DM display name the user hasn't linked)
  | "failed" // network/provider error; retried a limited number of times
  | "permission" // lookup possible but the user hasn't opted in
  | "fallback"; // no authorised source configured

export interface ProfileMeta {
  key: string;
  username: string | null;
  displayName: string | null;
  pictureUrl: string | null;
  profileUrl: string | null;
  source: AvatarSource;
  status: ResolutionStatus;
  fetchedAt: number | null;
  /** Data URLs never expire; remote URLs are never handed to components. */
  expiresAt: number | null;
  /** True when the image can be drawn into exports (always true for data URLs). */
  exportable: boolean;
  /** Only set when a source actually reports it. Never inferred. */
  verified?: boolean;
}

export interface AvatarRef {
  /** Stable key: "self", "u:<username>" or "p:<display name>". */
  key: string;
  username?: string | null;
  name?: string | null;
}

interface RemoteResult {
  username: string;
  name: string | null;
  image: string | null;
  fetchedAt: number;
}

/** Lookup priorities: lower runs first. */
export const PRIORITY = { self: 0, favourite: 1, bestie: 2, creators: 3, conversations: 4, reels: 5, story: 6, lazy: 9 } as const;

const LOOKUP_CAP = 60; // max external lookups per session (server enforces its own limits too)
const BATCH = 5;
const TIMEOUT_MS = 12_000;
const MAX_ATTEMPTS = 2;
const CACHE_TTL = 24 * 3_600_000;

let version = 0;
const listeners = new Set<() => void>();
let ownerPhoto: string | null = null;
const userPhotos = new Map<string, string>();
const linkedUsernames = new Map<string, string>(); // "p:<name>" → username (user-asserted)
const remote = new Map<string, RemoteResult | null>(); // null = looked up, nothing found
const failures = new Map<string, number>();
const inflight = new Set<string>();
const wanted = new Map<string, { ref: AvatarRef; priority: number }>();
let lookups = 0;
let stopped: null | "rate_limited" | "not_configured" = null;
let lookupEnabled = false;
let lookupAvailable: boolean | null = null;
let probing: Promise<void> | null = null;
let controller: AbortController | null = null;

function emit() {
  version++;
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** The verified username for a ref: from the export, or one the user linked. */
export function usernameOf(ref: AvatarRef): string | null {
  return (ref.username ? normalizeUsername(ref.username) : null) ?? linkedUsernames.get(ref.key) ?? null;
}

export function resolveProfile(ref: AvatarRef): ProfileMeta {
  const username = usernameOf(ref);
  const base = { key: ref.key, username, displayName: ref.name ?? null, profileUrl: profileUrl(username), fetchedAt: null, expiresAt: null, exportable: true };
  if (ref.key === "self" && ownerPhoto) return { ...base, pictureUrl: ownerPhoto, source: "archive", status: "resolved" };
  const r = username ? remote.get(username) : undefined;
  if (r?.image) return { ...base, displayName: r.name ?? base.displayName, pictureUrl: r.image, source: "meta", status: "resolved", fetchedAt: r.fetchedAt };
  const mine = userPhotos.get(ref.key);
  if (mine) return { ...base, pictureUrl: mine, source: "user", status: "resolved" };
  return { ...base, pictureUrl: null, source: "fallback", status: statusFor(username) };
}

function statusFor(username: string | null): ResolutionStatus {
  if (!username) return "unidentified";
  if (inflight.has(username)) return "resolving";
  if (remote.has(username)) return "unavailable";
  if ((failures.get(username) ?? 0) >= MAX_ATTEMPTS) return "failed";
  if (lookupAvailable === false) return "fallback";
  if (!lookupEnabled) return "permission";
  if (stopped) return "failed";
  return "pending";
}

function useRegistryVersion() {
  return useSyncExternalStore(subscribe, () => version, () => 0);
}

export function useProfile(ref: AvatarRef): ProfileMeta {
  useRegistryVersion();
  return resolveProfile(ref);
}

/**
 * Like useProfile, but only registers the account for lookup once its element is
 * on screen (for long lists such as followers and following).
 */
export function useLazyProfile<T extends Element>(ref: AvatarRef): [ProfileMeta, React.RefObject<T | null>] {
  useRegistryVersion();
  const el = useRef<T>(null);
  const key = ref.key;
  const username = ref.username ?? null;
  useEffect(() => {
    const node = el.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        prefetchProfiles([{ key, username }], PRIORITY.lazy);
        io.disconnect();
      }
    }, { rootMargin: "120px" });
    io.observe(node);
    return () => io.disconnect();
  }, [key, username]);
  return [resolveProfile(ref), el];
}

export function useAvatarSettings() {
  useRegistryVersion();
  return {
    lookupEnabled,
    lookupAvailable,
    lookups,
    cap: LOOKUP_CAP,
    stopped,
    userPhotoKeys: [...userPhotos.keys()],
    hasOwnerPhoto: !!ownerPhoto,
    queued: [...wanted.values()].filter((w) => statusFor(usernameOf(w.ref)) === "pending").length,
  };
}

export interface ProfileDebugRow {
  key: string;
  username: string | null;
  priority: number;
  status: ResolutionStatus;
  source: AvatarSource;
  provider: string | null;
  hasImage: boolean;
  cached: "hit" | "miss" | "none";
  attempts: number;
  reason: string | null;
}

/**
 * Development diagnostics: one row per account the registry knows about. Contains
 * usernames and states only — never image data, credentials or archive content.
 */
export function useProfileDebug(): { rows: ProfileDebugRow[]; lookupEnabled: boolean; lookupAvailable: boolean | null; stopped: typeof stopped; lookups: number; cap: number } {
  useRegistryVersion();
  const rows = [...wanted.values()]
    .sort((a, b) => a.priority - b.priority)
    .map(({ ref, priority }) => {
      const p = resolveProfile(ref);
      const u = p.username;
      const hit = u ? remote.get(u) : undefined;
      const reason =
        p.status === "resolved"
          ? null
          : p.status === "unidentified"
            ? "No username in the export (display name only). Link one to look it up."
            : p.status === "permission"
              ? "Lookup is switched off (no consent yet)."
              : p.status === "fallback"
                ? "Server lookup not configured (META_GRAPH_TOKEN / META_IG_USER_ID missing)."
                : p.status === "unavailable"
                  ? "Provider returned no picture (personal, private, deleted or unknown account)."
                  : p.status === "failed"
                    ? stopped === "rate_limited"
                      ? "Stopped after a rate-limit response."
                      : `Lookup failed ${failures.get(u ?? "") ?? 0}×.`
                    : null;
      return {
        key: ref.key,
        username: u,
        priority,
        status: p.status,
        source: p.source,
        provider: p.source === "meta" ? "meta-business-discovery" : p.source === "archive" ? "archive" : p.source === "user" ? "user photo" : null,
        hasImage: !!p.pictureUrl,
        cached: !u ? "none" : hit === undefined ? "miss" : "hit",
        attempts: failures.get(u ?? "") ?? 0,
        reason,
      } satisfies ProfileDebugRow;
    });
  return { rows, lookupEnabled, lookupAvailable, stopped, lookups, cap: LOOKUP_CAP };
}

/** Every picture currently resolved for these refs (used to warm exports). */
export function resolvedPictures(refs: AvatarRef[]): string[] {
  return refs.map((r) => resolveProfile(r).pictureUrl).filter((u): u is string => !!u);
}

// ───────────────────────── Local sources ─────────────────────────

export async function setOwnerPhoto(photo: { type: string; data: Uint8Array } | null | undefined) {
  if (!photo) {
    if (ownerPhoto) {
      ownerPhoto = null;
      emit();
    }
    return;
  }
  try {
    ownerPhoto = await toAvatarDataUrl(bytesToBlob(photo.data, photo.type));
  } catch {
    ownerPhoto = null;
  }
  emit();
}

/** A photo the user chose for someone. Validated, re-encoded and kept in memory only. */
export async function setUserPhoto(key: string, file: File): Promise<boolean> {
  try {
    userPhotos.set(key, await toAvatarDataUrl(file));
    emit();
    return true;
  } catch {
    return false;
  }
}
export function removeUserPhoto(key: string) {
  if (userPhotos.delete(key)) emit();
}

/**
 * Link a DM participant (known only by display name) to the Instagram username the
 * user says it is. Returns false when the username isn't valid. Pass null to unlink.
 */
export function linkUsername(key: string, raw: string | null): boolean {
  if (raw === null || raw.trim() === "") {
    if (linkedUsernames.delete(key)) emit();
    return true;
  }
  const u = normalizeUsername(raw);
  if (!u || key === "self" || key.startsWith("u:")) return false;
  linkedUsernames.set(key, u);
  emit();
  if (lookupEnabled) void runLookups();
  return true;
}
export const linkedUsername = (key: string) => linkedUsernames.get(key) ?? null;

export function clearAvatars() {
  controller?.abort();
  controller = null;
  ownerPhoto = null;
  userPhotos.clear();
  linkedUsernames.clear();
  remote.clear();
  failures.clear();
  inflight.clear();
  wanted.clear();
  lookups = 0;
  stopped = null;
  lookupEnabled = false;
  emit();
}

// ───────────────────────── Authorised external lookup (opt-in) ─────────────────────────

async function probe() {
  if (lookupAvailable !== null) return;
  probing ??= (async () => {
    try {
      const r = await fetch("/api/avatar", { cache: "no-store", signal: AbortSignal.timeout(5000) });
      const j = r.ok ? ((await r.json()) as { configured?: boolean }) : null;
      lookupAvailable = !!j?.configured;
    } catch {
      lookupAvailable = false;
    }
    emit();
  })();
  await probing;
}

export function checkLookupAvailable() {
  void probe();
}

export function setLookupEnabled(on: boolean) {
  lookupEnabled = on;
  if (!on) controller?.abort();
  emit();
  if (on) void runLookups();
}

/** Register accounts the experience shows (deduplicated). Looks them up only if allowed. */
export function prefetchProfiles(refs: AvatarRef[], priority: number = PRIORITY.story) {
  let changed = false;
  for (const r of refs) {
    const cur = wanted.get(r.key);
    if (!cur || priority < cur.priority) {
      wanted.set(r.key, { ref: cur ? { ...cur.ref, ...r } : r, priority });
      changed = true;
    }
  }
  if (!changed) return;
  emit();
  if (lookupEnabled) void runLookups();
}

type PostResult = { results: RemoteResult[] } | { stop: "rate_limited" | "not_configured" } | null;

async function post(usernames: string[], signal: AbortSignal): Promise<PostResult> {
  try {
    const r = await fetch("/api/avatar", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ usernames }),
      cache: "no-store",
      signal: AbortSignal.any ? AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]) : signal,
    });
    if (r.status === 429) return { stop: "rate_limited" };
    if (r.status === 501 || r.status === 403) return { stop: "not_configured" };
    if (!r.ok) return null;
    const j = (await r.json()) as { results?: { username: string; name: string | null; image: string | null }[] };
    return { results: (j.results ?? []).map((x) => ({ ...x, fetchedAt: Date.now() })) };
  } catch {
    return null;
  }
}

let running = false;
async function runLookups() {
  if (running || stopped || !lookupEnabled) return;
  running = true;
  controller = new AbortController();
  const signal = controller.signal;
  try {
    await probe();
    if (!lookupAvailable) return;
    while (lookupEnabled && !stopped && !signal.aborted && lookups < LOOKUP_CAP) {
      const now = Date.now();
      const todo = [...wanted.values()]
        .sort((a, b) => a.priority - b.priority)
        .map((w) => usernameOf(w.ref))
        .filter((u): u is string => {
          if (!u || inflight.has(u) || (failures.get(u) ?? 0) >= MAX_ATTEMPTS) return false;
          const hit = remote.get(u);
          return hit === undefined || (hit !== null && now - hit.fetchedAt > CACHE_TTL);
        })
        .filter((u, i, a) => a.indexOf(u) === i)
        .slice(0, Math.min(BATCH, LOOKUP_CAP - lookups));
      if (todo.length === 0) break;
      todo.forEach((u) => inflight.add(u));
      lookups += todo.length;
      emit();
      const res = await post(todo, signal);
      todo.forEach((u) => inflight.delete(u));
      if (res && "stop" in res) {
        stopped = res.stop;
      } else if (res === null) {
        for (const u of todo) failures.set(u, (failures.get(u) ?? 0) + 1);
        if (!signal.aborted) await new Promise((r) => setTimeout(r, 1500));
      } else {
        const byName = new Map(res.results.map((x) => [x.username, x]));
        for (const u of todo) {
          const hit = byName.get(u);
          let image: string | null = null;
          if (hit?.image?.startsWith("data:image/")) {
            // Re-validate on our side: decode and re-encode to a fixed-size JPEG.
            try {
              image = await toAvatarDataUrl(await (await fetch(hit.image)).blob());
            } catch {
              image = null;
            }
          }
          remote.set(u, hit ? { ...hit, image } : null);
        }
      }
      emit();
    }
  } finally {
    running = false;
    emit();
  }
}

// ───────────────────────── Refs ─────────────────────────

export const selfRef = (name: string | null, username: string | null): AvatarRef => ({ key: "self", name, username: normalizeUsername(username) });
export const creatorRef = (username: string): AvatarRef => {
  const u = normalizeUsername(username);
  return { key: u ? `u:${u}` : `p:${username}`, username: u, name: null };
};
/** DM participants: the export only has display names, so no username is ever guessed. */
export const personRef = (name: string): AvatarRef => ({ key: `p:${name}`, name, username: null });
