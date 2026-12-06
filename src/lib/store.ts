"use client";
/**
 * App state. Imported data lives in memory only, unless the user explicitly
 * opts in to "Remember on this device" (IndexedDB, same browser only).
 */
import { useMemo, useSyncExternalStore } from "react";
import type { ImportSource, NormalizedArchive } from "./types";
import type { PipelineEvent } from "./parser/pipeline";
import type { WorkerRequest, WorkerResponse } from "../workers/archive.worker";
import { computeStats, defaultYear, availableYears, type ScreenTimeInput, type Stats } from "./analytics";
import { classify, type PersonalityResult } from "./personality";
import { clearAvatars, setOwnerPhoto } from "./avatars/service";

export interface SharePrefs {
  hideUsernames: boolean;
  hideMessages: boolean;
  hideScreenTime: boolean;
  hideFollowers: boolean;
  /** Use generated avatars instead of real profile photos on share cards and slides. */
  hidePhotos: boolean;
  displayName: string;
}

export interface AppState {
  phase: "idle" | "processing" | "ready" | "error";
  archive: NormalizedArchive | null;
  progress: PipelineEvent | null;
  error: { code: string; message: string } | null;
  year: number | null;
  ownerOverride: string | null;
  screenTime: ScreenTimeInput | null;
  persist: boolean;
  share: SharePrefs;
  /** Conversation chosen for Friendship Wrapped (kept in memory, never in the URL). */
  friendId: string | null;
  hydrated: boolean;
  /** Start time for the current processing run (for the UI only). */
  startedAt: number | null;
}

const initial: AppState = {
  phase: "idle",
  archive: null,
  progress: null,
  error: null,
  year: null,
  ownerOverride: null,
  screenTime: null,
  persist: false,
  share: { hideUsernames: false, hideMessages: false, hideScreenTime: false, hideFollowers: false, hidePhotos: false, displayName: "" },
  friendId: null,
  hydrated: false,
  startedAt: null,
};

let state: AppState = initial;
const listeners = new Set<() => void>();
let worker: Worker | null = null;
const objectUrls = new Set<string>();

function set(patch: Partial<AppState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}
export const getState = () => state;
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useApp(): AppState {
  return useSyncExternalStore(subscribe, getState, () => initial);
}

// ───────────────────────────── Processing ─────────────────────────────

function spawn(req: WorkerRequest) {
  worker?.terminate();
  const w = new Worker(new URL("../workers/archive.worker.ts", import.meta.url), { type: "module" });
  worker = w;
  set({ phase: "processing", progress: null, error: null, startedAt: Date.now() });
  w.onmessage = (e: MessageEvent<WorkerResponse>) => {
    if (worker !== w) return;
    const msg = e.data;
    if (msg.type === "progress") set({ progress: msg.event });
    else if (msg.type === "done") {
      w.terminate();
      worker = null;
      const archive = msg.archive;
      const year = defaultYear(archive, Date.now());
      const demo = archive.source === "demo";
      clearAvatars();
      void setOwnerPhoto(archive.ownerPhoto);
      set({
        phase: "ready",
        archive,
        year,
        ownerOverride: null,
        friendId: null,
        screenTime: demo ? { kind: "daily", minutes: 95 } : state.screenTime,
        share: { ...state.share, displayName: demo ? "Ava (demo)" : state.share.displayName },
      });
      if (state.persist) void saveToDevice();
    } else {
      w.terminate();
      worker = null;
      set({ phase: "error", error: { code: msg.code, message: msg.message } });
    }
  };
  w.onerror = () => {
    if (worker !== w) return;
    w.terminate();
    worker = null;
    set({ phase: "error", error: { code: "WORKER", message: "The background processor crashed. Your browser may have run out of memory." } });
  };
  w.postMessage(req);
}

export function startImport(files: File[], source: ImportSource) {
  spawn({ type: "process", files, source });
}
export function startDemo() {
  spawn({ type: "demo" });
}
export function cancelProcessing() {
  worker?.terminate();
  worker = null;
  set({ phase: state.archive ? "ready" : "idle", progress: null, startedAt: null });
}
export function dismissError() {
  set({ phase: state.archive ? "ready" : "idle", error: null });
}

// ───────────────────────────── Settings ─────────────────────────────

export function setYear(year: number) {
  set({ year });
  if (state.persist) void saveToDevice();
}
export function setOwner(name: string) {
  set({ ownerOverride: name });
  if (state.persist) void saveToDevice();
}
export function setScreenTime(st: ScreenTimeInput | null) {
  set({ screenTime: st });
  if (state.persist) void saveToDevice();
}
export function setSharePrefs(patch: Partial<SharePrefs>) {
  set({ share: { ...state.share, ...patch } });
}
export function setFriend(id: string | null) {
  set({ friendId: id });
}

export function trackObjectUrl(url: string) {
  objectUrls.add(url);
}

// ───────────────────────────── Clearing ─────────────────────────────

export async function clearAllData() {
  worker?.terminate();
  worker = null;
  objectUrls.forEach((u) => URL.revokeObjectURL(u));
  objectUrls.clear();
  try {
    // Remove every Scrollback key (persistence flag, guide checkmarks, …).
    for (const k of Object.keys(localStorage)) if (k.startsWith("scrollback:")) localStorage.removeItem(k);
  } catch {}
  await idbDelete().catch(() => {});
  clearAvatars();
  set({ ...initial, hydrated: true });
}

// ───────────────────────────── Opt-in persistence ─────────────────────────────

const PERSIST_KEY = "scrollback:persist";
const DB = "scrollback";
const STORE = "archive";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function idbPut(value: unknown) {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(value, "current");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}
async function idbGet<T>(): Promise<T | undefined> {
  const db = await openDb();
  const v = await new Promise<T | undefined>((resolve, reject) => {
    const req = db.transaction(STORE).objectStore(STORE).get("current");
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return v;
}
async function idbDelete() {
  if (typeof indexedDB === "undefined") return;
  await new Promise<void>((resolve) => {
    const req = indexedDB.deleteDatabase(DB);
    req.onsuccess = req.onerror = req.onblocked = () => resolve();
  });
}

interface Saved {
  archive: NormalizedArchive;
  year: number | null;
  ownerOverride: string | null;
  screenTime: ScreenTimeInput | null;
}

async function saveToDevice() {
  if (!state.archive) return;
  await idbPut({ archive: state.archive, year: state.year, ownerOverride: state.ownerOverride, screenTime: state.screenTime } satisfies Saved).catch(() => {});
}

export async function setPersist(on: boolean) {
  set({ persist: on });
  try {
    if (on) localStorage.setItem(PERSIST_KEY, "1");
    else localStorage.removeItem(PERSIST_KEY);
  } catch {}
  if (on) await saveToDevice();
  else await idbDelete();
}

let hydrating = false;
export async function hydrate() {
  if (state.hydrated || hydrating) return;
  hydrating = true;
  let persist = false;
  try {
    persist = localStorage.getItem(PERSIST_KEY) === "1";
  } catch {}
  if (persist && !state.archive) {
    const saved = await idbGet<Saved>().catch(() => undefined);
    if (saved?.archive) {
      set({ archive: saved.archive, year: saved.year, ownerOverride: saved.ownerOverride, screenTime: saved.screenTime, phase: "ready" });
      void setOwnerPhoto(saved.archive.ownerPhoto);
    }
  }
  set({ persist, hydrated: true });
  hydrating = false;
}

// ───────────────────────────── Derived data ─────────────────────────────

export function ownerName(s: AppState): string | null {
  return s.ownerOverride ?? s.archive?.owner.messageName ?? null;
}

const statsCache = new WeakMap<NormalizedArchive, Map<string, Stats>>();
export function statsFor(s: AppState, year = s.year): Stats | null {
  if (!s.archive || year === null) return null;
  const key = `${year}|${ownerName(s)}|${JSON.stringify(s.screenTime)}`;
  let m = statsCache.get(s.archive);
  if (!m) statsCache.set(s.archive, (m = new Map()));
  let st = m.get(key);
  if (!st) {
    st = computeStats(s.archive, { year, ownerName: ownerName(s), screenTime: s.screenTime, now: Date.now() });
    m.set(key, st);
  }
  return st;
}

export function useStats(): Stats | null {
  const s = useApp();
  return useMemo(() => statsFor(s), [s]);
}

export function usePersonality(): PersonalityResult | null {
  const stats = useStats();
  return useMemo(() => (stats ? classify(stats) : null), [stats]);
}

export function useYears(): number[] {
  const s = useApp();
  return useMemo(() => (s.archive ? availableYears(s.archive) : []), [s.archive]);
}

// ───────────────────────────── Demo preview (landing page) ─────────────────────────────

let demoPreview: Promise<NormalizedArchive> | null = null;
/** Runs the demo fixture through the real pipeline in a throwaway worker, without touching app state. */
export function loadDemoArchive(): Promise<NormalizedArchive> {
  if (!demoPreview) {
    demoPreview = new Promise((resolve, reject) => {
      const w = new Worker(new URL("../workers/archive.worker.ts", import.meta.url), { type: "module" });
      w.onmessage = (e: MessageEvent<WorkerResponse>) => {
        if (e.data.type === "done") {
          w.terminate();
          resolve(e.data.archive);
        } else if (e.data.type === "error") {
          w.terminate();
          demoPreview = null;
          reject(new Error(e.data.message));
        }
      };
      w.onerror = () => {
        w.terminate();
        demoPreview = null;
        reject(new Error("worker failed"));
      };
      w.postMessage({ type: "demo" } satisfies WorkerRequest);
    });
  }
  return demoPreview;
}
