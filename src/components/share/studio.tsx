"use client";
/**
 * ShareStudio — "SHARE YOUR MOMENT." The share modal for every story.
 *
 *   PHOTO      the story's final composed state as a PNG (live preview = same DOM).
 *   ANIMATION  the whole story animation as MP4 (H.264), WebM or GIF, rendered
 *              frame-by-frame by the StoryExportEngine. The preview is a real
 *              low-resolution render of the same timeline, played by an
 *              independent player (play / pause / replay / scrub).
 *
 * Interface animation here is CSS-only on purpose: while an export renders, Motion
 * runs on the export's manual clock, so Motion-driven UI would freeze.
 *
 * Privacy settings are applied to the story *data* before rendering, so hidden
 * values never exist in any frame. Nothing is uploaded; sharing is always an
 * explicit user action (download or the device's own share sheet).
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { SharePrefs } from "@/lib/store";
import { downloadBlob } from "@/lib/export";
import { ExportCancelled, renderStillPng } from "@/lib/export/engine";
import { detectCapabilities, MIME, type AnimFormat, type Capabilities } from "@/lib/export/encoders";
import { exportAnimation, renderPreviewFrames, type JobProgress } from "@/lib/export/job";
import { C, Grain, Ribbon, Starburst } from "../graphics/art";
import { ScaledFrame, StaticContext } from "../story/primitives";
import { BACKDROPS, ExportComposition, RATIOS, type BackdropId, type RatioId } from "./composition";
import { fileName, type ShareTarget } from "./targets";

type Mode = "photo" | "animation";
type Quality = "standard" | "high";

const QUALITY: Record<Quality, { label: string; hint: string; videoW: number; fps: number; bitrate: number; gifW: number; gifFps: number }> = {
  standard: { label: "Standard", hint: "Faster, smaller, made for socials", videoW: 720, fps: 30, bitrate: 5e6, gifW: 360, gifFps: 10 },
  high: { label: "High", hint: "Full resolution, higher bitrate", videoW: 1080, fps: 30, bitrate: 12e6, gifW: 480, gifFps: 12.5 },
};

const PREVIEW_FPS = 10;
const PREVIEW_W = 270;

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
const mb = (bytes: number) => (bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`);

function outputSize(ratio: RatioId, mode: Mode, format: AnimFormat, q: Quality) {
  const r = RATIOS[ratio];
  if (mode === "photo") return { w: r.w, h: r.h, fps: 0 };
  const Q = QUALITY[q];
  const w = format === "gif" ? Q.gifW : Q.videoW;
  return { w: even(w), h: even((w * r.h) / r.w), fps: format === "gif" ? Q.gifFps : Q.fps };
}

/** Pre-export size estimates. Clearly labelled as estimates in the UI. */
function estimate(mode: Mode, format: AnimFormat, q: Quality, ratio: RatioId, duration: number) {
  const { w, h, fps } = outputSize(ratio, mode, format, q);
  if (mode === "photo") return w * h * 0.8;
  if (format === "gif") return w * h * fps * duration * 0.16;
  return (QUALITY[q].bitrate * duration) / 8;
}

function useIsDesktop() {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia("(min-width: 1024px)");
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia("(min-width: 1024px)").matches,
    () => true,
  );
}

const canNativeShare = () => typeof navigator !== "undefined" && typeof navigator.share === "function" && typeof navigator.canShare === "function";

// ───────────────────────────── Preview frames ─────────────────────────────

interface PreviewState {
  key: string;
  urls: string[];
  total: number;
  done: boolean;
  error: string | null;
}

/**
 * Renders the animated preview (real frames of the export timeline at low size),
 * restarting when the composition changes. Pauses while an export owns the engine.
 */
function useAnimatedPreview(node: ReactNode, key: string, ratio: RatioId, duration: number, active: boolean, run: React.RefObject<Promise<void> | null>) {
  const [pv, setPv] = useState<PreviewState | null>(null);
  const done = useRef<string | null>(null);
  const live = useRef(new Set<string>());

  useEffect(() => {
    if (!active || done.current === key) return;
    const ctrl = new AbortController();
    const r = RATIOS[ratio];
    const outW = PREVIEW_W;
    const outH = Math.round((PREVIEW_W * r.h) / r.w);
    const timer = setTimeout(async () => {
      // Wait for whatever owns the renderer (an aborted preview or an export) to let go.
      await run.current?.catch(() => {});
      if (ctrl.signal.aborted) return;
      const urls: string[] = [];
      for (const u of live.current) URL.revokeObjectURL(u);
      live.current.clear();
      const total = Math.max(1, Math.round(duration * PREVIEW_FPS));
      setPv({ key, urls: [], total, done: false, error: null });
      const p = renderPreviewFrames({
        node,
        width: r.w,
        height: r.h,
        outW,
        outH,
        fps: PREVIEW_FPS,
        duration,
        signal: ctrl.signal,
        onFrame: (blob) => {
          const u = URL.createObjectURL(blob);
          live.current.add(u);
          urls.push(u);
          setPv({ key, urls: urls.slice(), total, done: false, error: null });
        },
      })
        .then(() => {
          done.current = key;
          setPv({ key, urls: urls.slice(), total, done: true, error: null });
        })
        .catch((e) => {
          if (e instanceof ExportCancelled || ctrl.signal.aborted) return;
          setPv({ key, urls: urls.slice(), total, done: false, error: "We couldn't build the preview. The export may still work." });
        });
      run.current = p;
      await p.catch(() => {});
      if (run.current === p) run.current = null;
    }, 220);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [node, key, ratio, duration, active, run]);

  useEffect(() => {
    const set = live.current;
    return () => {
      for (const u of set) URL.revokeObjectURL(u);
      set.clear();
    };
  }, []);

  return pv && pv.key === key ? pv : null;
}

// ───────────────────────────── Player ─────────────────────────────

function Player({ pv, duration, aspect, building }: { pv: PreviewState | null; duration: number; aspect: string; building: string }) {
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(true);
  const available = pv?.urls.length ?? 0;
  const total = pv?.total ?? Math.round(duration * PREVIEW_FPS);
  const shown = Math.min(frame, Math.max(0, available - 1));

  useEffect(() => {
    if (!playing || !pv) return;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const tick = (now: number) => {
      acc += now - last;
      last = now;
      const step = Math.floor(acc / (1000 / PREVIEW_FPS));
      if (step > 0) {
        acc -= step * (1000 / PREVIEW_FPS);
        setFrame((f) => {
          const next = Math.min(f + step, total - 1);
          // Hold on the last rendered frame while the rest are still being built.
          if (next >= pv.urls.length) return Math.max(0, pv.urls.length - 1);
          if (next >= total - 1) setPlaying(false);
          return next;
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, pv, total]);

  const atEnd = shown >= total - 1 && !!pv?.done;
  const t = (shown / PREVIEW_FPS).toFixed(1);
  return (
    <div className="flex h-full w-full flex-col">
      <div className="relative min-h-0 flex-1">
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="relative max-h-full max-w-full overflow-hidden rounded-xl border-[3px] border-ink bg-ink" style={{ aspectRatio: aspect, height: "100%" }}>
            {available > 0 ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={pv!.urls[shown]} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-3 text-center text-white">
                <Starburst className="h-12 w-12 animate-spin-slow" fill={C.acid} points={14} inner={0.6} />
                <p className="font-grotesk text-xs font-bold uppercase">{building}</p>
              </div>
            )}
            {pv && !pv.done && available > 0 && (
              <span className="absolute left-2 top-2 rounded-full bg-ink/80 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                Building preview {Math.round((available / total) * 100)}%
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="mt-2 flex items-center gap-2" data-no-tap>
        <button
          type="button"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[3px] border-ink bg-acid text-ink disabled:opacity-40"
          aria-label={atEnd ? "Replay preview" : playing ? "Pause preview" : "Play preview"}
          disabled={!available}
          onClick={() => {
            if (atEnd) {
              setFrame(0);
              setPlaying(true);
            } else setPlaying((p) => !p);
          }}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
            {atEnd ? (
              <path d="M12 5V2L7 6l5 4V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z" fill="currentColor" />
            ) : playing ? (
              <path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor" />
            ) : (
              <path d="M8 5v14l11-7z" fill="currentColor" />
            )}
          </svg>
        </button>
        <button
          type="button"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[3px] border-ink bg-white text-ink disabled:opacity-40"
          aria-label="Replay from the start"
          disabled={!available}
          onClick={() => {
            setFrame(0);
            setPlaying(true);
          }}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
            <path d="M6 5h2v14H6zM20 5v14l-10-7z" fill="currentColor" />
          </svg>
        </button>
        <input
          type="range"
          aria-label="Preview position"
          className="studio-range min-w-0 flex-1"
          min={0}
          max={Math.max(0, total - 1)}
          value={shown}
          onChange={(e) => {
            setPlaying(false);
            setFrame(Math.min(Number(e.target.value), Math.max(0, available - 1)));
          }}
          style={{ ["--buf" as string]: `${(available / total) * 100}%` }}
        />
        <span className="w-[86px] shrink-0 text-right font-mono text-xs font-bold tabular-nums">
          {t}s / {duration.toFixed(1)}s
        </span>
      </div>
    </div>
  );
}

// ───────────────────────────── Bits ─────────────────────────────

function Chip({ on, onClick, children, disabled, title }: { on: boolean; onClick: () => void; children: ReactNode; disabled?: boolean; title?: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      title={title}
      onClick={onClick}
      className={`min-h-11 rounded-2xl border-[3px] border-ink px-3 py-1.5 text-left font-grotesk text-sm font-extrabold uppercase transition active:translate-y-[2px] disabled:cursor-not-allowed disabled:opacity-40 ${on ? "bg-acid shadow-[3px_3px_0_#141019]" : "bg-white hover:bg-cream"}`}
    >
      {children}
    </button>
  );
}

function Switch({ label, checked, onChange, hint, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string; disabled?: boolean }) {
  const id = useId();
  return (
    <label htmlFor={id} className={`flex min-h-11 items-center justify-between gap-3 py-1 text-sm font-semibold ${disabled ? "opacity-60" : "cursor-pointer"}`}>
      <span>
        {label}
        {hint && <span className="block text-xs font-medium opacity-70">{hint}</span>}
      </span>
      <span className="relative inline-flex shrink-0">
        <input id={id} type="checkbox" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-7 w-12 rounded-full border-[3px] border-ink bg-white transition peer-checked:bg-acid peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-pink" />
        <span className="pointer-events-none absolute left-1 top-1 h-5 w-5 rounded-full border-2 border-ink bg-ink transition peer-checked:translate-x-5 peer-checked:bg-pink" />
      </span>
    </label>
  );
}

function Section({ title, children, open, onToggle }: { title: string; children: ReactNode; open: boolean; onToggle: () => void }) {
  return (
    <div className="rounded-2xl border-[3px] border-ink bg-white">
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex min-h-12 w-full items-center justify-between px-4 font-grotesk text-sm font-extrabold uppercase">
        {title}
        <span aria-hidden className={`transition-transform ${open ? "rotate-180" : ""}`}>
          ▾
        </span>
      </button>
      {open && <div className="border-t-[3px] border-ink px-4 pb-3 pt-2">{children}</div>}
    </div>
  );
}

const Icon = {
  image: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
      <rect x="3" y="4" width="18" height="16" rx="3" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <circle cx="9" cy="10" r="2" fill="currentColor" />
      <path d="M4 18l5-5 4 4 3-3 4 4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
    </svg>
  ),
  play: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
      <rect x="3" y="4" width="18" height="16" rx="3" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <path d="M10 8.5v7l6-3.5z" fill="currentColor" />
    </svg>
  ),
  down: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
      <path d="M12 3v12M7 10l5 5 5-5M5 20h14" stroke="currentColor" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  share: (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
      <path d="M12 3v12M7 8l5-5 5 5M5 14v5h14v-5" stroke="currentColor" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
};

// ───────────────────────────── Progress ─────────────────────────────

type Job =
  | { state: "idle" }
  | { state: "running"; action: "download" | "share"; mode: Mode; progress: JobProgress | null }
  | { state: "error"; action: "download" | "share"; message: string }
  | { state: "ready-to-share"; file: File }
  | { state: "done"; name: string; size: number; how: "downloaded" | "shared" };

function stageText(mode: Mode, p: JobProgress | null, format: AnimFormat): { title: string; detail: string } {
  if (!p || p.stage === "assets") return { title: "Getting your moment ready...", detail: "Loading fonts, profile pictures and artwork" };
  if (mode === "photo") return { title: "Rendering the good stuff...", detail: "Drawing every pixel at full resolution" };
  if (p.stage === "frames") {
    const title = p.fraction < 0.35 ? "Making your stats move..." : p.fraction < 0.7 ? "Rendering the good stuff..." : "Adding a little internet magic...";
    return { title, detail: `Frame ${p.frame} of ${p.total} rendered and encoded` };
  }
  return { title: "Almost ready for your story...", detail: format === "gif" ? "Writing the GIF" : `Finalising the ${format.toUpperCase()} file` };
}

function ProgressPanel({ job, format, onCancel }: { job: Extract<Job, { state: "running" }>; format: AnimFormat; onCancel: () => void }) {
  const { title, detail } = stageText(job.mode, job.progress, format);
  const pct = job.mode === "animation" && job.progress ? Math.round(job.progress.fraction * 100) : null;
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center overflow-hidden bg-ink/92 p-6 text-white" role="status" aria-live="polite">
      <Starburst className="absolute -left-16 -top-16 h-56 w-56 animate-spin-slow" fill={C.pink} points={16} inner={0.68} />
      <Starburst className="absolute -bottom-20 -right-12 h-64 w-64 animate-spin-slow" fill={C.violet} points={20} inner={0.74} />
      <Ribbon className="absolute -right-40 top-10 w-[520px] opacity-80" variant={2} />
      {/* Film strip */}
      <div className="pointer-events-none absolute inset-x-0 bottom-10 h-16 overflow-hidden opacity-70" aria-hidden>
        <div className="studio-film flex h-full w-[200%] gap-3">
          {Array.from({ length: 24 }, (_, i) => (
            <span key={i} className="h-full w-12 shrink-0 rounded-md border-[3px] border-white/70" style={{ background: [C.acid, C.pink, C.lav, C.tang][i % 4] }} />
          ))}
        </div>
      </div>
      <div className="relative w-full max-w-md text-center">
        <p className="poster text-[clamp(2rem,6vw,3.2rem)] leading-[0.95] text-acid">{title}</p>
        <p className="mt-3 text-sm font-semibold text-white/80">{detail}</p>
        <div className="mt-6 h-5 overflow-hidden rounded-full border-[3px] border-white bg-white/10">
          {pct !== null ? (
            <div className="h-full rounded-full bg-acid transition-[width] duration-200" style={{ width: `${pct}%` }} />
          ) : (
            <div className="studio-indeterminate h-full w-1/3 rounded-full bg-acid" />
          )}
        </div>
        <p className="mt-2 font-mono text-sm font-bold tabular-nums">{pct !== null ? `${pct}%` : "Working…"}</p>
        <button type="button" onClick={onCancel} className="mt-6 min-h-11 rounded-full border-[3px] border-white px-6 font-grotesk font-extrabold uppercase hover:bg-white hover:text-ink">
          Cancel
        </button>
      </div>
    </div>
  );
}

// ───────────────────────────── Studio ─────────────────────────────

export function ShareStudio({ target, onClose }: { target: ShareTarget; onClose: () => void }) {
  const desktop = useIsDesktop();
  const [mode, setMode] = useState<Mode>("photo");
  const [ratio, setRatio] = useState<RatioId>("story");
  const [backdrop, setBackdrop] = useState<BackdropId>("original");
  const [quality, setQuality] = useState<Quality>("high");
  const [picked, setPicked] = useState<AnimFormat | null>(null);
  const [prefs, setPrefs] = useState<SharePrefs>(target.prefs);
  const [caps, setCaps] = useState<Capabilities | null>(null);
  const [job, setJob] = useState<Job>({ state: "idle" });
  const [open, setOpen] = useState<{ privacy: boolean; advanced: boolean }>({ privacy: false, advanced: false });
  const engineRun = useRef<Promise<void> | null>(null);
  const jobCtrl = useRef<AbortController | null>(null);
  const cache = useRef<{ key: string; blob: Blob; name: string } | null>(null);
  const dialog = useRef<HTMLDivElement>(null);

  const format: AnimFormat = picked ?? (caps?.mp4 ? "mp4" : caps?.webm ? "webm" : "gif");
  const out = outputSize(ratio, mode, format, quality);

  useEffect(() => {
    let live = true;
    const { w, h } = outputSize(ratio, "animation", "mp4", quality);
    detectCapabilities(w, h).then((c) => live && setCaps(c));
    return () => {
      live = false;
    };
  }, [ratio, quality]);

  const composition = useMemo(
    () => (
      <ExportComposition ratio={ratio} backdrop={backdrop} bg={target.bg} title={target.title} year={target.year}>
        {target.render(prefs)}
      </ExportComposition>
    ),
    [ratio, backdrop, target, prefs],
  );
  const compKey = `${target.id}|${ratio}|${backdrop}|${JSON.stringify(prefs)}`;
  const exporting = job.state === "running";
  const pv = useAnimatedPreview(composition, compKey, ratio, target.duration, !exporting && (desktop || mode === "animation"), engineRun);

  // Focus management: focus the dialog on open, restore on close.
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    dialog.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      prev?.focus?.();
    };
  }, []);

  const cancel = useCallback(() => jobCtrl.current?.abort(), []);
  const close = useCallback(() => {
    jobCtrl.current?.abort();
    onClose();
  }, [onClose]);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        if (jobCtrl.current && !jobCtrl.current.signal.aborted && job.state === "running") cancel();
        else close();
      }
    };
    window.addEventListener("keydown", on, true);
    return () => window.removeEventListener("keydown", on, true);
  }, [cancel, close, job.state]);

  // Abort anything in flight if the studio unmounts.
  useEffect(() => () => jobCtrl.current?.abort(), []);

  const ext = mode === "photo" ? "png" : format;
  const name = fileName(target, ext);
  const settingsKey = `${compKey}|${mode}|${format}|${quality}`;

  const deliver = async (blob: Blob, action: "download" | "share") => {
    if (action === "download") {
      downloadBlob(blob, name);
      setJob({ state: "done", name, size: blob.size, how: "downloaded" });
      return;
    }
    const file = new File([blob], name, { type: blob.type || MIME[format] });
    if (!canNativeShare() || !navigator.canShare({ files: [file] })) {
      downloadBlob(blob, name);
      setJob({ state: "done", name, size: blob.size, how: "downloaded" });
      return;
    }
    try {
      await navigator.share({ files: [file], title: `Scrollback ${target.year}`, text: `My ${target.year} on Instagram, wrapped by Scrollback.` });
      setJob({ state: "done", name, size: blob.size, how: "shared" });
    } catch (e) {
      const n = (e as Error).name;
      // The share sheet needs a fresh tap if rendering took a while.
      if (n === "NotAllowedError") setJob({ state: "ready-to-share", file });
      else setJob({ state: "idle" });
    }
  };

  const run = async (action: "download" | "share") => {
    if (job.state === "running" || jobCtrl.current) return; // no duplicate jobs
    if (cache.current?.key === settingsKey) return deliver(cache.current.blob, action);
    const ctrl = new AbortController();
    jobCtrl.current = ctrl;
    setJob({ state: "running", action, mode, progress: null });
    try {
      // The preview renderer shares the engine; let it stop first.
      await engineRun.current?.catch(() => {});
      if (ctrl.signal.aborted) throw new ExportCancelled();
      const r = RATIOS[ratio];
      let blob: Blob;
      if (mode === "photo") {
        blob = await renderStillPng(composition, r.w, r.h, r.w, r.h);
        if (ctrl.signal.aborted) throw new ExportCancelled();
      } else {
        const o = outputSize(ratio, "animation", format, quality);
        const p = exportAnimation({
          node: composition,
          width: r.w,
          height: r.h,
          outW: o.w,
          outH: o.h,
          fps: o.fps,
          duration: target.duration,
          format,
          codec: format === "mp4" ? caps?.mp4 : format === "webm" ? caps?.webm : null,
          bitrate: QUALITY[quality].bitrate,
          signal: ctrl.signal,
          onProgress: (progress) => setJob({ state: "running", action, mode, progress }),
        });
        engineRun.current = p.then(() => {});
        blob = await p;
      }
      cache.current = { key: settingsKey, blob, name };
      jobCtrl.current = null;
      await deliver(blob, action);
    } catch (e) {
      jobCtrl.current = null;
      if (e instanceof ExportCancelled || ctrl.signal.aborted) setJob({ state: "idle" });
      else setJob({ state: "error", action, message: (e as Error).message || "Something went wrong while rendering." });
    } finally {
      engineRun.current = null;
    }
  };

  const setPref = (patch: Partial<SharePrefs>) => setPrefs((p) => ({ ...p, ...patch }));
  const R = RATIOS[ratio];
  const aspect = `${R.w} / ${R.h}`;
  const est = estimate(mode, format, quality, ratio, target.duration);
  const primary = mode === "photo" ? "Download photo" : format === "gif" ? "Download GIF" : "Download video";
  const shareLabel = mode === "photo" ? "Share photo" : "Share animation";
  const formatNote =
    format === "webm"
      ? "This browser can't encode MP4 (H.264), so video is saved as WebM. WebM plays in most browsers but may not upload to Instagram; GIF or Photo are safer there."
      : format === "gif"
        ? "GIFs loop silently and are capped at a lower size and frame rate to keep files manageable."
        : "H.264 MP4 at 30 fps, the format Instagram Stories expects. Exports are silent.";

  const photoPreview = (
    <StaticContext.Provider value>
      <ScaledFrame width={R.w} height={R.h} className="h-full w-full">
        {composition}
      </ScaledFrame>
    </StaticContext.Provider>
  );
  const animPreview = <Player key={compKey} pv={pv} duration={target.duration} aspect={aspect} building="Rendering the real animation…" />;

  const optionCard = (m: Mode, children: ReactNode) => {
    const on = mode === m;
    return (
      <div
        key={m}
        role="radio"
        aria-checked={on}
        tabIndex={0}
        onClick={() => setMode(m)}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setMode(m))}
        className={`group relative flex min-h-0 cursor-pointer flex-col rounded-[26px] border-[4px] p-3 transition ${on ? "studio-selected border-ink bg-acid shadow-[8px_8px_0_#7800F5]" : "border-ink bg-cream hover:-translate-y-0.5"}`}
      >
        <div className="flex items-center gap-2">
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-[3px] border-ink ${on ? "bg-ink text-acid" : "bg-white text-ink"}`}>{m === "photo" ? Icon.image : Icon.play}</span>
          <div className="min-w-0">
            <p className="poster text-2xl leading-none">{m === "photo" ? "Photo" : "Animation"}</p>
            <p className="text-xs font-bold opacity-80">{m === "photo" ? "One frame. All the vibes." : "The full reveal, ready to share."}</p>
          </div>
        </div>
        <p className={`mt-2 w-fit max-w-full truncate rounded-full border-[3px] border-ink px-2 py-0.5 font-mono text-[11px] font-bold ${on ? "bg-pink" : "bg-white"}`}>
          {m === "photo" ? `PNG · ${R.w}×${R.h}` : `${target.duration.toFixed(1)}s · ${[caps?.mp4 && "MP4", caps?.webm && "WebM", "GIF"].filter(Boolean).join(" / ")}`}
        </p>
        <div className="relative mt-3 min-h-0 flex-1">{children}</div>
        {on && (
          <span className="absolute -right-3 -top-3 flex h-9 w-9 items-center justify-center rounded-full border-[3px] border-ink bg-pink font-black text-ink" aria-hidden>
            ✓
          </span>
        )}
      </div>
    );
  };

  const settings = (
    <div className="flex flex-col gap-3">
      <div>
        <p className="mb-1.5 font-grotesk text-xs font-extrabold uppercase tracking-wide">Size</p>
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Aspect ratio">
          {(Object.keys(RATIOS) as RatioId[]).map((id) => {
            const r = RATIOS[id];
            return (
              <Chip key={id} on={ratio === id} onClick={() => setRatio(id)}>
                <span className="flex items-center gap-2">
                  <span className="inline-block shrink-0 rounded-[3px] border-2 border-ink bg-white" style={{ width: 14 * (r.w / r.h) + 4, height: 18 }} aria-hidden />
                  <span>
                    {r.ratio}
                    <span className="block text-[10px] font-bold normal-case opacity-70">{r.hint}</span>
                  </span>
                </span>
              </Chip>
            );
          })}
        </div>
      </div>
      {mode === "animation" && (
        <div>
          <p className="mb-1.5 font-grotesk text-xs font-extrabold uppercase tracking-wide">Format</p>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Animation format">
            <Chip on={format === "mp4"} disabled={!caps?.mp4} title={caps && !caps.mp4 ? "This browser can't encode H.264 video" : undefined} onClick={() => setPicked("mp4")}>
              MP4
            </Chip>
            <Chip on={format === "gif"} onClick={() => setPicked("gif")}>
              GIF
            </Chip>
            <Chip on={format === "webm"} disabled={!caps?.webm} title={caps && !caps.webm ? "This browser can't encode WebM" : undefined} onClick={() => setPicked("webm")}>
              WebM
            </Chip>
          </div>
          <p className="mt-1.5 text-xs font-medium opacity-80">{caps ? formatNote : "Checking what this browser can encode…"}</p>
        </div>
      )}
      <Section title="Privacy" open={open.privacy} onToggle={() => setOpen((o) => ({ ...o, privacy: !o.privacy }))}>
        <Switch label="Hide usernames" checked={prefs.hideUsernames} onChange={(v) => setPref({ hideUsernames: v })} />
        <Switch label="Hide profile pictures" checked={prefs.hidePhotos} onChange={(v) => setPref({ hidePhotos: v })} />
        <Switch label="Hide message counts" checked={prefs.hideMessages} onChange={(v) => setPref({ hideMessages: v })} />
        <Switch label="Hide sensitive stats" hint="Screen time and follower counts" checked={prefs.hideScreenTime && prefs.hideFollowers} onChange={(v) => setPref({ hideScreenTime: v, hideFollowers: v })} />
        <label className="mt-1 block text-sm font-semibold">
          Display name
          <input
            value={prefs.displayName}
            maxLength={40}
            onChange={(e) => setPref({ displayName: e.target.value })}
            placeholder="Leave empty to use your name"
            className="mt-1 min-h-11 w-full rounded-xl border-[3px] border-ink px-3 font-medium"
          />
        </label>
        <Switch label="Audio" hint="Exports are always silent" checked={false} disabled onChange={() => {}} />
        <p className="mt-1 text-xs opacity-70">Applied to the story data before rendering, so hidden details never appear in any frame. These settings only affect this export.</p>
      </Section>
      <Section title="Colour & quality" open={open.advanced} onToggle={() => setOpen((o) => ({ ...o, advanced: !o.advanced }))}>
        <p className="font-grotesk text-xs font-extrabold uppercase">Colour</p>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {(Object.keys(BACKDROPS) as BackdropId[]).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={backdrop === id}
              disabled={ratio === "story"}
              onClick={() => setBackdrop(id)}
              className={`flex min-h-11 items-center gap-2 rounded-full border-[3px] border-ink px-3 text-xs font-bold disabled:opacity-40 ${backdrop === id ? "bg-acid" : "bg-white"}`}
            >
              <span className="h-4 w-4 rounded-full border-2 border-ink" style={{ background: BACKDROPS[id].bg ?? `linear-gradient(135deg, ${target.bg} 50%, ${C.cream} 50%)` }} aria-hidden />
              {BACKDROPS[id].label}
            </button>
          ))}
        </div>
        <p className="mt-1 text-xs opacity-70">{ratio === "story" ? "Colour variations apply to the 4:5 and 1:1 post layouts." : "Sets the poster background around your story."}</p>
        {mode === "animation" && (
          <>
            <p className="mt-3 font-grotesk text-xs font-extrabold uppercase">Quality</p>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {(Object.keys(QUALITY) as Quality[]).map((q) => {
                const o = outputSize(ratio, "animation", format, q);
                return (
                  <Chip key={q} on={quality === q} onClick={() => setQuality(q)}>
                    {QUALITY[q].label}
                    <span className="block text-[10px] font-bold normal-case opacity-70">
                      {o.w}×{o.h} · {o.fps} fps · ≈{mb(estimate("animation", format, q, ratio, target.duration))}
                    </span>
                  </Chip>
                );
              })}
            </div>
            <p className="mt-1 text-xs opacity-70">{QUALITY[quality].hint}. Sizes are estimates; the real size is shown after export.</p>
          </>
        )}
      </Section>
    </div>
  );

  const shareSupported = canNativeShare();
  const actions = (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => run("download")}
          disabled={exporting}
          className="btn-sticker flex min-h-14 flex-1 items-center justify-center gap-2 rounded-2xl border-[4px] border-ink bg-pink px-4 font-grotesk text-lg font-extrabold uppercase text-ink shadow-[5px_5px_0_#141019] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none disabled:opacity-60"
        >
          {Icon.down}
          {primary}
        </button>
        {shareSupported && (
          <button
            type="button"
            onClick={() => run("share")}
            disabled={exporting}
            aria-label={shareLabel}
            className="flex min-h-14 items-center justify-center gap-2 rounded-2xl border-[4px] border-ink bg-white px-4 font-grotesk font-extrabold uppercase text-ink shadow-[5px_5px_0_#141019] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none disabled:opacity-60"
          >
            {Icon.share}
            <span className="hidden sm:inline">Share</span>
          </button>
        )}
      </div>
      <p className="text-center text-xs font-semibold opacity-80">
        {name} · ≈{mb(est)} {mode === "animation" ? `· ${out.w}×${out.h}` : ""}
        {!shareSupported && " · Sharing isn't available in this browser, so files download."}
      </p>
    </div>
  );

  const status =
    job.state === "done" ? (
      <div className="flex items-center gap-2 rounded-2xl border-[3px] border-ink bg-acid px-3 py-2 text-sm font-bold" role="status">
        <span aria-hidden>✓</span>
        <span className="min-w-0 flex-1 truncate">
          {job.how === "shared" ? "Shared" : "Saved"} {job.name} · {mb(job.size)}
        </span>
        <button type="button" className="underline" onClick={() => setJob({ state: "idle" })}>
          OK
        </button>
      </div>
    ) : job.state === "error" ? (
      <div className="rounded-2xl border-[3px] border-ink bg-tang px-3 py-2 text-sm font-bold" role="alert">
        <p>That didn&apos;t render: {job.message}</p>
        <div className="mt-2 flex gap-2">
          <button type="button" className="min-h-11 rounded-full border-[3px] border-ink bg-white px-4 font-extrabold uppercase" onClick={() => run(job.action)}>
            Retry
          </button>
          {mode === "animation" && format !== "gif" && (
            <button type="button" className="min-h-11 rounded-full border-[3px] border-ink bg-white px-4 font-extrabold uppercase" onClick={() => setPicked("gif")}>
              Try GIF
            </button>
          )}
        </div>
      </div>
    ) : job.state === "ready-to-share" ? (
      <div className="flex items-center gap-2 rounded-2xl border-[3px] border-ink bg-lav px-3 py-2 text-sm font-bold">
        <span className="min-w-0 flex-1">Your file is ready.</span>
        <button
          type="button"
          className="min-h-11 rounded-full border-[3px] border-ink bg-pink px-4 font-extrabold uppercase"
          onClick={async () => {
            const file = job.file;
            try {
              await navigator.share({ files: [file], title: `Scrollback ${target.year}` });
              setJob({ state: "done", name: file.name, size: file.size, how: "shared" });
            } catch {
              setJob({ state: "idle" });
            }
          }}
        >
          Share now
        </button>
      </div>
    ) : null;

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center lg:items-center lg:p-6" data-no-tap>
      <button type="button" aria-label="Close sharing" tabIndex={-1} className="studio-fade absolute inset-0 bg-ink/75 backdrop-blur-sm" onClick={close} />
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="studio-title"
        tabIndex={-1}
        className="studio-in relative flex h-[100dvh] w-full flex-col overflow-hidden bg-cream text-ink outline-none lg:h-auto lg:max-h-[min(920px,calc(100dvh-48px))] lg:max-w-[1180px] lg:rounded-[34px] lg:border-[5px] lg:border-ink lg:shadow-[14px_14px_0_#7800F5]"
      >
        <Grain opacity={0.08} />
        {/* Header */}
        <div className="safe-pt relative flex shrink-0 items-center justify-between gap-3 border-b-[4px] border-ink bg-violet px-4 py-3 text-white lg:px-7 lg:py-5">
          <Starburst className="pointer-events-none absolute -top-10 right-24 hidden h-28 w-28 animate-spin-slow opacity-90 sm:block" fill={C.acid} points={18} inner={0.7} />
          <div className="relative min-w-0">
            <h2 id="studio-title" className="poster text-[clamp(1.9rem,6vw,3.4rem)] leading-[0.9] text-acid">
              Share your moment.
            </h2>
            <p className="mt-1 truncate text-sm font-semibold text-white/85">
              Make it a poster or let the whole story play. <span className="opacity-70">· {target.title}</span>
            </p>
          </div>
          <button type="button" onClick={close} aria-label="Close" className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[3px] border-ink bg-white text-ink hover:bg-acid">
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {desktop ? (
          <div className="relative grid min-h-0 flex-1 grid-cols-[1fr_380px] gap-6 overflow-hidden p-6">
            <div className="grid min-h-0 grid-cols-2 gap-5" role="radiogroup" aria-label="Share as">
              {optionCard("photo", <div className="absolute inset-0">{photoPreview}</div>)}
              {optionCard(
                "animation",
                <div className="absolute inset-0" onClick={(e) => mode === "animation" && e.stopPropagation()}>
                  {animPreview}
                </div>,
              )}
            </div>
            <div className="flex min-h-0 flex-col gap-3">
              <div className="min-h-0 flex-1 overflow-y-auto pr-1">{settings}</div>
              {status}
              {actions}
            </div>
          </div>
        ) : (
          <>
            <div className="relative min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-3">
              <div className="grid grid-cols-2 gap-2 rounded-2xl border-[3px] border-ink bg-white p-1" role="radiogroup" aria-label="Share as">
                {(["photo", "animation"] as Mode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={mode === m}
                    onClick={() => setMode(m)}
                    className={`flex min-h-12 items-center justify-center gap-2 rounded-xl font-grotesk font-extrabold uppercase transition ${mode === m ? "bg-acid shadow-[inset_0_0_0_3px_#141019]" : ""}`}
                  >
                    {m === "photo" ? Icon.image : Icon.play}
                    <span>
                      {m === "photo" ? "Photo" : "Animation"}
                      <span className="block text-[10px] font-bold normal-case opacity-70">{m === "photo" ? `PNG · ${R.w}×${R.h}` : `${target.duration.toFixed(1)}s · ${format.toUpperCase()}`}</span>
                    </span>
                  </button>
                ))}
              </div>
              <p className="mt-2 text-center text-sm font-bold">{mode === "photo" ? "One frame. All the vibes." : "The full reveal, ready to share."}</p>
              <div className="mx-auto mt-2 flex h-[min(42dvh,560px)] justify-center">
                {mode === "photo" ? (
                  <div className="relative h-full overflow-hidden rounded-xl border-[3px] border-ink shadow-[6px_6px_0_#7800F5]" style={{ aspectRatio: aspect }}>
                    {photoPreview}
                  </div>
                ) : (
                  <div className="h-full w-full">{animPreview}</div>
                )}
              </div>
              <div className="mt-4">{settings}</div>
            </div>
            <div className="safe-pb relative shrink-0 border-t-[4px] border-ink bg-cream px-4 pt-3">
              {status && <div className="mb-2">{status}</div>}
              {actions}
              <div className="h-3" />
            </div>
          </>
        )}

        {job.state === "running" && <ProgressPanel job={job} format={format} onCancel={cancel} />}
      </div>
    </div>
  );
}
