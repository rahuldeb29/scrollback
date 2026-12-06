"use client";
/**
 * PNG export. Renders a card at its native pixel size into an off-screen,
 * static (animation-free) React root, waits for fonts, then rasterises it
 * with html-to-image (SVG foreignObject → <canvas>). Everything happens in the
 * browser; nothing is uploaded.
 */
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { toSvg } from "html-to-image";
import { StaticContext } from "@/components/story/primitives";

export const FORMATS = {
  story: { w: 1080, h: 1920, label: "Story", ratio: "9:16" },
  portrait: { w: 1080, h: 1350, label: "Portrait", ratio: "4:5" },
  square: { w: 1080, h: 1080, label: "Square", ratio: "1:1" },
  landscape: { w: 1920, h: 1080, label: "Landscape", ratio: "16:9" },
} as const;
export type FormatId = keyof typeof FORMATS;

/** Waits a frame, but never hangs when the tab is hidden (rAF is paused there). */
const nextFrame = () => new Promise((r) => {
  const t = setTimeout(() => r(null), 60);
  requestAnimationFrame(() => {
    clearTimeout(t);
    r(null);
  });
});

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const t = setTimeout(() => reject(new Error("Image load timed out")), 20000);
    img.onload = () => {
      clearTimeout(t);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(t);
      reject(new Error("Couldn't rasterize the card"));
    };
    img.src = src;
  });
}

export async function renderToPngBlob(element: ReactNode, width: number, height: number): Promise<Blob> {
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  Object.assign(host.style, { position: "fixed", left: "-20000px", top: "0", width: `${width}px`, height: `${height}px`, pointerEvents: "none", zIndex: "-1" });
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    root.render(
      <StaticContext.Provider value={true}>
        <div style={{ width, height, position: "relative", overflow: "hidden" }}>{element}</div>
      </StaticContext.Provider>,
    );
    await nextFrame();
    await nextFrame();
    await withTimeout(document.fonts.ready, 3000);
    const imgs = Array.from(host.querySelectorAll("img"));
    await Promise.all(imgs.map((i) => (i.complete ? null : withTimeout(new Promise((r) => ((i.onload = r), (i.onerror = r))), 5000))));
    await nextFrame();
    const node = host.firstElementChild as HTMLElement;
    // Serialize to SVG (fonts inlined), then rasterize ourselves. html-to-image's own
    // rasterizer waits on requestAnimationFrame, which never fires in background tabs.
    const svg = await toSvg(node, { width, height, cacheBust: false });
    const img = await loadImage(svg);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    // Draw twice: Safari sometimes paints SVG-embedded fonts only on the second draw.
    ctx.drawImage(img, 0, 0, width, height);
    await new Promise((r) => setTimeout(r, 30));
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
    if (!blob) throw new Error("Rendering failed");
    return blob;
  } finally {
    root.unmount();
    host.remove();
  }
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export type ShareOutcome = "shared" | "downloaded" | "cancelled" | "copied";

/** Web Share API with files, falling back to a download. */
export async function shareBlob(blob: Blob, filename: string, text: string): Promise<ShareOutcome> {
  const file = new File([blob], filename, { type: "image/png" });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], text });
      return "shared";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "cancelled";
    }
  }
  downloadBlob(blob, filename);
  return "downloaded";
}

export async function copyBlob(blob: Blob): Promise<boolean> {
  try {
    if (!("ClipboardItem" in window) || !navigator.clipboard?.write) return false;
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    return true;
  } catch {
    return false;
  }
}

export function canCopyImage(): boolean {
  return typeof window !== "undefined" && "ClipboardItem" in window && !!navigator.clipboard?.write;
}
