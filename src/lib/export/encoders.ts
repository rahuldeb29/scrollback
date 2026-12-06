"use client";
/**
 * Encoders for the StoryExportEngine. All encoding happens in this browser:
 *
 *   MP4  – H.264 (avc) via WebCodecs, muxed by Mediabunny into a real ISO-BMFF
 *          (.mp4, fast-start) container. Offered only when the browser can encode
 *          H.264 at the requested size.
 *   WebM – VP9 (or VP8) via WebCodecs, muxed by Mediabunny. Fallback when H.264
 *          encoding isn't available.
 *   GIF  – gifenc in a worker, one 256-colour palette per frame. Always available.
 *
 * Exports are silent: Scrollback's interface sounds are not part of the story art.
 */
import { BufferTarget, CanvasSource, canEncodeVideo, Mp4OutputFormat, Output, WebMOutputFormat, type VideoCodec } from "mediabunny";
import type { GifRequest, GifResponse } from "@/workers/gif.worker";

export type AnimFormat = "mp4" | "webm" | "gif";

export interface Capabilities {
  webcodecs: boolean;
  mp4: VideoCodec | null;
  webm: VideoCodec | null;
  gif: true;
}

const capCache = new Map<string, Promise<Capabilities>>();

/** Feature-detect real encoder support for a given output size. */
export function detectCapabilities(width = 1080, height = 1920): Promise<Capabilities> {
  const key = `${width}x${height}`;
  if (!capCache.has(key)) {
    capCache.set(
      key,
      (async () => {
        const webcodecs = typeof window !== "undefined" && "VideoEncoder" in window;
        if (!webcodecs) return { webcodecs, mp4: null, webm: null, gif: true };
        const can = async (c: VideoCodec) => {
          try {
            return await canEncodeVideo(c, { width, height, bitrate: 6e6 });
          } catch {
            return false;
          }
        };
        const mp4: VideoCodec | null = (await can("avc")) ? "avc" : null;
        const webm: VideoCodec | null = (await can("vp9")) ? "vp9" : (await can("vp8")) ? "vp8" : null;
        return { webcodecs, mp4, webm, gif: true };
      })(),
    );
  }
  return capCache.get(key)!;
}

export interface FrameSink {
  /** Encode the canvas's current contents as frame `index`. Resolves when the encoder can take more. */
  add(index: number): Promise<void>;
  finish(): Promise<Blob>;
  cancel(): Promise<void>;
}

export const MIME: Record<AnimFormat, string> = { mp4: "video/mp4", webm: "video/webm", gif: "image/gif" };

/** Video sink: frames go straight from the canvas into the encoder (bounded queue). */
export async function createVideoSink(format: "mp4" | "webm", codec: VideoCodec, canvas: HTMLCanvasElement, fps: number, bitrate: number): Promise<FrameSink> {
  const target = new BufferTarget();
  const output = new Output({ format: format === "mp4" ? new Mp4OutputFormat({ fastStart: "in-memory" }) : new WebMOutputFormat(), target });
  const source = new CanvasSource(canvas, { codec, bitrate, keyFrameInterval: 2, latencyMode: "quality" });
  output.addVideoTrack(source, { frameRate: fps });
  await output.start();
  return {
    // Mediabunny's add() applies backpressure, so at most a few frames are queued.
    add: (i) => source.add(i / fps, 1 / fps),
    async finish() {
      await output.finalize();
      const buf = target.buffer;
      if (!buf || buf.byteLength === 0) throw new Error("The encoder produced an empty file");
      return new Blob([buf], { type: MIME[format] });
    },
    async cancel() {
      try {
        await output.cancel();
      } catch {}
    },
  };
}

/** GIF sink: downsamples each frame and hands it to the worker (one frame in flight). */
export function createGifSink(canvas: HTMLCanvasElement, fps: number, width: number, height: number): FrameSink {
  const worker = new Worker(new URL("../../workers/gif.worker.ts", import.meta.url), { type: "module" });
  const small = document.createElement("canvas");
  small.width = width;
  small.height = height;
  const ctx = small.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  let waiting: { resolve: (r: GifResponse) => void; reject: (e: Error) => void } | null = null;
  worker.onmessage = (e: MessageEvent<GifResponse>) => {
    const w = waiting;
    waiting = null;
    if (e.data.type === "error") w?.reject(new Error(e.data.message));
    else w?.resolve(e.data);
  };
  worker.onerror = () => {
    waiting?.reject(new Error("GIF encoder crashed"));
    waiting = null;
  };
  const send = (msg: GifRequest, transfer: Transferable[] = []) =>
    new Promise<GifResponse>((resolve, reject) => {
      waiting = { resolve, reject };
      worker.postMessage(msg, transfer);
    });
  const delay = Math.round(1000 / fps);
  return {
    async add() {
      ctx.drawImage(canvas, 0, 0, width, height);
      const data = ctx.getImageData(0, 0, width, height).data.buffer as ArrayBuffer;
      await send({ type: "frame", data, width, height, delay }, [data]);
    },
    async finish() {
      const r = await send({ type: "finish" });
      worker.terminate();
      if (r.type !== "done") throw new Error("GIF encoding failed");
      return new Blob([r.bytes], { type: MIME.gif });
    },
    async cancel() {
      worker.terminate();
      waiting?.reject(new Error("cancelled"));
      waiting = null;
    },
  };
}
