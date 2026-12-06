"use client";
/**
 * Google Drive import using official Google APIs:
 *  - Google Identity Services token model (OAuth 2.0, popup) for an access token
 *  - Google Picker for choosing one file
 *  - Drive API v3 `files.get?alt=media` to download that file into the browser
 *
 * Scope: `drive.file` only — grants access to files the user explicitly opens
 * with the Picker, not the whole Drive. The access token lives in memory for
 * the duration of the import and is revoked afterwards. Nothing is stored.
 */

export const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
const MAX_BYTES = 4 * 1024 ** 3;

export interface DriveConfig {
  clientId: string;
  apiKey: string;
  appId: string;
}

export function getDriveConfig(): DriveConfig | null {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_API_KEY ?? "";
  const appId = process.env.NEXT_PUBLIC_GOOGLE_APP_ID ?? "";
  if (!clientId || !apiKey || !appId) return null;
  return { clientId, apiKey, appId };
}

export class DriveError extends Error {
  constructor(
    public code: "CANCELLED" | "DENIED" | "EXPIRED" | "FORBIDDEN" | "NOT_FOUND" | "TOO_LARGE" | "WRONG_TYPE" | "NETWORK" | "SCRIPT" | "UNKNOWN",
    message: string,
  ) {
    super(message);
  }
}

// ── Minimal typings for the bits of the Google libraries we use ──
interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}
interface TokenClient {
  callback: (r: TokenResponse) => void;
  error_callback?: (e: { type: string }) => void;
  requestAccessToken: (o?: { prompt?: string }) => void;
}
interface PickerDoc {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes?: number | string;
}
interface PickerData {
  action: string;
  docs?: PickerDoc[];
}
type GoogleNS = {
  accounts: {
    oauth2: {
      initTokenClient: (cfg: { client_id: string; scope: string; callback: (r: TokenResponse) => void; error_callback?: (e: { type: string }) => void }) => TokenClient;
      revoke: (token: string, done?: () => void) => void;
    };
  };
  picker: {
    PickerBuilder: new () => PickerBuilder;
    DocsView: new (viewId?: string) => DocsView;
    ViewId: { DOCS: string };
    Action: { PICKED: string; CANCEL: string };
    Feature: { NAV_HIDDEN: string };
  };
};
interface DocsView {
  setMimeTypes: (m: string) => DocsView;
  setIncludeFolders: (b: boolean) => DocsView;
  setSelectFolderEnabled: (b: boolean) => DocsView;
  setMode?: (m: string) => DocsView;
}
interface PickerBuilder {
  addView: (v: DocsView) => PickerBuilder;
  setOAuthToken: (t: string) => PickerBuilder;
  setDeveloperKey: (k: string) => PickerBuilder;
  setAppId: (id: string) => PickerBuilder;
  setCallback: (cb: (d: PickerData) => void) => PickerBuilder;
  setTitle: (t: string) => PickerBuilder;
  setOrigin: (o: string) => PickerBuilder;
  build: () => { setVisible: (v: boolean) => void; dispose?: () => void };
}
declare global {
  interface Window {
    google?: GoogleNS;
    gapi?: { load: (lib: string, cb: { callback: () => void; onerror: () => void }) => void };
  }
}

const scripts = new Map<string, Promise<void>>();
function loadScript(src: string): Promise<void> {
  if (!scripts.has(src)) {
    scripts.set(
      src,
      new Promise((resolve, reject) => {
        const el = document.createElement("script");
        el.src = src;
        el.async = true;
        el.onload = () => resolve();
        el.onerror = () => {
          scripts.delete(src);
          reject(new DriveError("SCRIPT", "Couldn't load Google's sign-in libraries. Check your connection or any content blockers."));
        };
        document.head.appendChild(el);
      }),
    );
  }
  return scripts.get(src)!;
}

async function loadLibraries() {
  await Promise.all([loadScript("https://accounts.google.com/gsi/client"), loadScript("https://apis.google.com/js/api.js")]);
  await new Promise<void>((resolve, reject) =>
    window.gapi!.load("picker", { callback: resolve, onerror: () => reject(new DriveError("SCRIPT", "Couldn't load Google Picker.")) }),
  );
}

let cachedToken: { token: string; expires: number } | null = null;

function requestToken(cfg: DriveConfig, prompt: "" | "consent"): Promise<string> {
  if (cachedToken && cachedToken.expires > Date.now() + 60_000 && prompt === "") return Promise.resolve(cachedToken.token);
  return new Promise((resolve, reject) => {
    const client = window.google!.accounts.oauth2.initTokenClient({
      client_id: cfg.clientId,
      scope: DRIVE_SCOPE,
      callback: (r) => {
        if (r.error || !r.access_token) {
          reject(new DriveError(r.error === "access_denied" ? "DENIED" : "UNKNOWN", r.error === "access_denied" ? "Google access wasn't granted." : (r.error_description ?? "Google sign-in failed.")));
          return;
        }
        cachedToken = { token: r.access_token, expires: Date.now() + (r.expires_in ?? 3600) * 1000 };
        resolve(r.access_token);
      },
      error_callback: (e) => {
        reject(new DriveError(e.type === "popup_closed" ? "CANCELLED" : e.type === "popup_failed_to_open" ? "DENIED" : "UNKNOWN", e.type === "popup_failed_to_open" ? "The Google sign-in popup was blocked. Allow popups for this site and try again." : "Google sign-in was closed."));
      },
    });
    client.requestAccessToken({ prompt });
  });
}

function pick(cfg: DriveConfig, token: string): Promise<PickerDoc> {
  return new Promise((resolve, reject) => {
    const g = window.google!.picker;
    const view = new g.DocsView(g.ViewId.DOCS).setMimeTypes("application/zip,application/x-zip-compressed,application/x-zip,application/octet-stream").setIncludeFolders(true).setSelectFolderEnabled(false);
    const picker = new g.PickerBuilder()
      .addView(view)
      .setOAuthToken(token)
      .setDeveloperKey(cfg.apiKey)
      .setAppId(cfg.appId)
      .setTitle("Choose your Instagram export ZIP")
      .setOrigin(window.location.origin)
      .setCallback((data) => {
        if (data.action === g.Action.PICKED && data.docs?.[0]) resolve(data.docs[0]);
        else if (data.action === g.Action.CANCEL) reject(new DriveError("CANCELLED", "No file was chosen."));
      })
      .build();
    picker.setVisible(true);
  });
}

async function download(doc: PickerDoc, token: string, onProgress: (f: number | null, bytes: number) => void, signal: AbortSignal): Promise<File> {
  let res: Response;
  try {
    res = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(doc.id)}?alt=media`, { headers: { Authorization: `Bearer ${token}` }, signal });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw new DriveError("CANCELLED", "Download cancelled.");
    throw new DriveError("NETWORK", "The download from Google Drive failed. Check your connection and try again.");
  }
  if (res.status === 401) throw new DriveError("EXPIRED", "Your Google session expired.");
  if (res.status === 403) throw new DriveError("FORBIDDEN", "Google Drive refused access to this file. Pick it again through the picker.");
  if (res.status === 404) throw new DriveError("NOT_FOUND", "That file couldn't be found in your Drive.");
  if (!res.ok || !res.body) throw new DriveError("NETWORK", `Google Drive returned an error (${res.status}).`);
  const total = Number(doc.sizeBytes ?? res.headers.get("Content-Length") ?? 0) || null;
  const reader = res.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value as Uint8Array<ArrayBuffer>);
    received += value.length;
    if (received > MAX_BYTES) {
      await reader.cancel();
      throw new DriveError("TOO_LARGE", "This file is larger than 4 GB.");
    }
    onProgress(total ? received / total : null, received);
  }
  return new File(chunks, doc.name || "instagram-export.zip", { type: doc.mimeType || "application/zip" });
}

export type DrivePhase = "loading" | "authorizing" | "picking" | "downloading";

/** Full flow. Resolves with the chosen file, downloaded into memory. */
export async function importFromDrive(opts: { onPhase: (p: DrivePhase) => void; onProgress: (f: number | null, bytes: number) => void; signal: AbortSignal }): Promise<File> {
  const cfg = getDriveConfig();
  if (!cfg) throw new DriveError("UNKNOWN", "Google Drive isn't configured on this deployment.");
  opts.onPhase("loading");
  await loadLibraries();
  opts.onPhase("authorizing");
  let token = await requestToken(cfg, "");
  opts.onPhase("picking");
  const doc = await pick(cfg, token);
  const size = Number(doc.sizeBytes ?? 0);
  if (size > MAX_BYTES) throw new DriveError("TOO_LARGE", "This file is larger than 4 GB. Request a smaller export (shorter date range, lower media quality).");
  if (!/\.zip$/i.test(doc.name) && !/zip/.test(doc.mimeType)) throw new DriveError("WRONG_TYPE", `"${doc.name}" isn't a ZIP file. Choose the Instagram export ZIP.`);
  opts.onPhase("downloading");
  try {
    return await download(doc, token, opts.onProgress, opts.signal);
  } catch (e) {
    if (e instanceof DriveError && e.code === "EXPIRED") {
      cachedToken = null;
      token = await requestToken(cfg, "");
      return await download(doc, token, opts.onProgress, opts.signal);
    }
    throw e;
  } finally {
    revokeDriveToken();
  }
}

export function revokeDriveToken() {
  if (cachedToken && window.google?.accounts?.oauth2) {
    window.google.accounts.oauth2.revoke(cachedToken.token);
  }
  cachedToken = null;
}
