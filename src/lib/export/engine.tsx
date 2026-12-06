"use client";
/**
 * StoryExportEngine — frame renderer.
 *
 * Renders the *same* React story components the viewer plays, off-screen, on a
 * virtual clock, and rasterises any exact timestamp to a canvas:
 *
 *   • Motion runs on a manual clock (MotionGlobalConfig.useManualTiming +
 *     processFrame), which also keeps every animation in JS instead of WAAPI, so
 *     springs, counters, masks and reveals are evaluated at the requested time.
 *   • Story choreography timers (usePhase, counters) use a VirtualClock supplied
 *     through StoryClockContext instead of window.setTimeout.
 *   • CSS keyframe animations inside the story are paused and seeked.
 *   • Randomness in story art is seeded (rnd()), so preview == export.
 *
 * Each frame is serialised to SVG (html-to-image, fonts embedded once) and drawn
 * onto a canvas the caller hands to an encoder. Frames are streamed one at a time:
 * nothing keeps every uncompressed frame in memory.
 */
import type { ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { getFontEmbedCSS, toSvg } from "html-to-image";
import { MotionConfig, MotionGlobalConfig, processFrame } from "motion/react";
import { StaticContext, StoryClockContext, type StoryClock } from "@/components/story/primitives";

export class ExportCancelled extends Error {
  constructor() {
    super("Export cancelled");
    this.name = "ExportCancelled";
  }
}

/** Timers that only fire when the export advances virtual time. */
export class VirtualClock implements StoryClock {
  forceMotion = true;
  now = 0;
  private seq = 1;
  private timers = new Map<number, { at: number; cb: () => void }>();
  setTimeout(cb: () => void, ms: number): number {
    const id = this.seq++;
    this.timers.set(id, { at: this.now + Math.max(0, ms), cb });
    return id;
  }
  clearTimeout(id: number) {
    this.timers.delete(id);
  }
  /** Advance to `t` (ms), firing due timers in time order. */
  advance(t: number) {
    for (;;) {
      let next: [number, { at: number; cb: () => void }] | null = null;
      for (const e of this.timers) if (e[1].at <= t && (!next || e[1].at < next[1].at)) next = e;
      if (!next) break;
      this.timers.delete(next[0]);
      this.now = next[1].at;
      next[1].cb();
    }
    this.now = t;
  }
}

const macrotask = () => new Promise<void>((r) => setTimeout(r, 0));
async function settle(n = 2) {
  for (let i = 0; i < n; i++) await macrotask();
}
function withTimeout<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);
}
function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "sync";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Couldn't rasterise a frame"));
    img.src = src;
  });
}

/**
 * next/font ships several unicode-range subsets per family (latin, latin-ext,
 * vietnamese, cyrillic…). Every frame's SVG embeds the font CSS, so keep only the
 * faces whose ranges cover characters actually present in the composition.
 */
export function subsetFontCSS(css: string, text: string): string {
  const cps = new Set<number>();
  for (const ch of text) cps.add(ch.codePointAt(0)!);
  const covers = (range: string) =>
    range.split(",").some((part) => {
      const m = part.trim().replace(/^U\+/i, "").split("-");
      const lo = parseInt(m[0].replace(/\?/g, "0"), 16);
      const hi = m[1] ? parseInt(m[1], 16) : m[0].includes("?") ? parseInt(m[0].replace(/\?/g, "F"), 16) : lo;
      for (const c of cps) if (c >= lo && c <= hi) return true;
      return false;
    });
  return css.replace(/@font-face\s*{[^}]*}/g, (block) => {
    const r = /unicode-range:\s*([^;}]+)/i.exec(block);
    return !r || covers(r[1]) ? block : "";
  });
}

let busy = false;
/** Only one export render may own the manual clock at a time. */
export const isRendering = () => busy;

export interface FrameRenderer {
  /** Render the story at `ms` and draw it into `canvas` (scaled to the canvas size). */
  frame(ms: number, canvas: HTMLCanvasElement | OffscreenCanvas): Promise<void>;
  dispose(): void;
}

/**
 * Mount `node` (a width×height composition) off-screen for timed rendering.
 * `still` renders the static final state instead (photo exports).
 */
export async function createFrameRenderer(node: ReactNode, width: number, height: number, opts: { still?: boolean; signal?: AbortSignal } = {}): Promise<FrameRenderer> {
  if (busy) throw new Error("Another export is already rendering");
  busy = true;
  const clock = new VirtualClock();
  const prevManual = MotionGlobalConfig.useManualTiming;
  const t0 = performance.now();
  if (!opts.still) {
    MotionGlobalConfig.useManualTiming = true;
    processFrame(t0);
  }
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.setAttribute("data-export-host", "");
  Object.assign(host.style, { position: "fixed", left: "-30000px", top: "0", width: `${width}px`, height: `${height}px`, overflow: "hidden", pointerEvents: "none", contain: "strict" });
  document.body.appendChild(host);
  let root: Root | null = createRoot(host);
  const cssStart = new WeakMap<Animation, number>();
  let fontEmbedCSS: string | undefined;
  let disposed = false;

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    root?.unmount();
    root = null;
    host.remove();
    if (!opts.still) {
      MotionGlobalConfig.useManualTiming = prevManual;
      if (!prevManual) processFrame(performance.now());
    }
    busy = false;
  };

  try {
    root.render(
      <StoryClockContext.Provider value={clock}>
        <MotionConfig reducedMotion="never">
          <StaticContext.Provider value={!!opts.still}>
            <div style={{ width, height, position: "relative", overflow: "hidden" }}>{node}</div>
          </StaticContext.Provider>
        </MotionConfig>
      </StoryClockContext.Provider>,
    );
    await settle(3);
    if (!opts.still) processFrame(t0);
    await withTimeout(document.fonts.ready, 4000);
    // Every picture must be decoded before the first frame: no loading placeholders in output.
    const imgs = Array.from(host.querySelectorAll("img"));
    await Promise.all(imgs.map((i) => withTimeout(i.decode().catch(() => null), 6000)));
    const el = host.firstElementChild as HTMLElement;
    fontEmbedCSS = await withTimeout(getFontEmbedCSS(el), 8000).then((c) => (c ? subsetFontCSS(c, `${el.textContent ?? ""} 0123456789 abcdefghijklmnopqrstuvwxyz ABCDEFGHIJKLMNOPQRSTUVWXYZ .,:;!?%#@&()+-–—’“”…×·`) : undefined)).catch(() => undefined);
  } catch (e) {
    dispose();
    throw e;
  }

  return {
    async frame(ms, canvas) {
      if (disposed) throw new ExportCancelled();
      if (opts.signal?.aborted) throw new ExportCancelled();
      const el = host.firstElementChild as HTMLElement;
      if (!opts.still) {
        clock.advance(ms);
        // Let React commit timer-driven state and run effects, then step Motion to `ms`.
        await settle(2);
        processFrame(t0 + ms);
        await settle(1);
        processFrame(t0 + ms);
        // CSS keyframe animations inside the story: pause and seek to story time.
        for (const a of el.getAnimations({ subtree: true })) {
          if (!cssStart.has(a)) cssStart.set(a, ms);
          a.pause();
          a.currentTime = ms - cssStart.get(a)!;
        }
      }
      // Late-mounted images (e.g. a portrait that appears mid-story) must be decoded too.
      const pending = Array.from(el.querySelectorAll("img")).filter((i) => !i.complete);
      if (pending.length) await Promise.all(pending.map((i) => withTimeout(i.decode().catch(() => null), 4000)));
      const svg = await toSvg(el, { width, height, fontEmbedCSS, cacheBust: false, skipAutoScale: true });
      const img = await loadImage(svg);
      const ctx = canvas.getContext("2d") as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
      if (!ctx) throw new Error("Canvas unavailable");
      ctx.fillStyle = "#141019"; // never transparent
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    },
    dispose,
  };
}

/** Render a still (final composed state) to a PNG blob at `outW`×`outH`. */
export async function renderStillPng(node: ReactNode, width: number, height: number, outW = width, outH = height): Promise<Blob> {
  const r = await createFrameRenderer(node, width, height, { still: true });
  try {
    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    await r.frame(0, canvas);
    // Safari sometimes paints SVG-embedded fonts only on a second draw.
    await new Promise((res) => setTimeout(res, 30));
    await r.frame(0, canvas);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
    if (!blob) throw new Error("Rendering failed");
    return blob;
  } finally {
    r.dispose();
  }
}
