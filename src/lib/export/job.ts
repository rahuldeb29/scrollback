"use client";
/**
 * StoryExportEngine — jobs. Ties the frame renderer to an encoder with real,
 * measurable progress and cancellation:
 *
 *   assets → frames (render + encode, streamed) → finalizing → done
 *
 * Frames are rendered and encoded one at a time (bounded queue), so memory stays
 * flat regardless of length. Everything is local; nothing is uploaded.
 */
import type { ReactNode } from "react";
import { createFrameRenderer, ExportCancelled } from "./engine";
import { createGifSink, createVideoSink, type AnimFormat, type FrameSink } from "./encoders";
import type { VideoCodec } from "mediabunny";

export type JobStage = "assets" | "frames" | "finalizing" | "done";
export interface JobProgress {
  stage: JobStage;
  frame: number;
  total: number;
  /** 0–1, measured (assets ≈ 0.04, frames up to 0.96, finalizing to 1). */
  fraction: number;
}

export interface AnimationJob {
  node: ReactNode;
  /** Composition size (layout px). */
  width: number;
  height: number;
  /** Encoded size. */
  outW: number;
  outH: number;
  fps: number;
  /** Seconds. */
  duration: number;
  format: AnimFormat;
  codec?: VideoCodec | null;
  bitrate?: number;
  signal: AbortSignal;
  onProgress?: (p: JobProgress) => void;
}

export async function exportAnimation(job: AnimationJob): Promise<Blob> {
  const total = Math.max(1, Math.round(job.duration * job.fps));
  const report = (stage: JobStage, frame: number, fraction: number) => job.onProgress?.({ stage, frame, total, fraction });
  report("assets", 0, 0);
  const renderer = await createFrameRenderer(job.node, job.width, job.height, { signal: job.signal });
  const canvas = document.createElement("canvas");
  // Video encoders need even dimensions.
  canvas.width = job.format === "gif" ? job.width : job.outW & ~1;
  canvas.height = job.format === "gif" ? job.height : job.outH & ~1;
  if (job.format === "gif") {
    // GIF frames are rendered at composition size then downsampled by the sink.
    canvas.width = Math.min(job.width, job.outW * 2);
    canvas.height = Math.round((canvas.width * job.height) / job.width);
  }
  let sink: FrameSink | null = null;
  try {
    sink =
      job.format === "gif"
        ? createGifSink(canvas, job.fps, job.outW, job.outH)
        : await createVideoSink(job.format, job.codec ?? (job.format === "mp4" ? "avc" : "vp9"), canvas, job.fps, job.bitrate ?? 6e6);
    report("frames", 0, 0.04);
    for (let i = 0; i < total; i++) {
      if (job.signal.aborted) throw new ExportCancelled();
      await renderer.frame((i * 1000) / job.fps, canvas);
      await sink.add(i);
      report("frames", i + 1, 0.04 + 0.92 * ((i + 1) / total));
    }
    report("finalizing", total, 0.97);
    const blob = await sink.finish();
    sink = null;
    report("done", total, 1);
    return blob;
  } catch (e) {
    await sink?.cancel();
    throw job.signal.aborted ? new ExportCancelled() : e;
  } finally {
    renderer.dispose();
    canvas.width = canvas.height = 0; // release the backing store now
  }
}

/**
 * Preview frames for the in-modal player: the same renderer at a small size, as
 * JPEG blobs streamed to `onFrame` (cheap to hold, decoded on demand by the player).
 */
export async function renderPreviewFrames(opts: {
  node: ReactNode;
  width: number;
  height: number;
  outW: number;
  outH: number;
  fps: number;
  duration: number;
  signal: AbortSignal;
  onFrame: (frame: Blob, index: number, total: number) => void;
}): Promise<void> {
  const total = Math.max(1, Math.round(opts.duration * opts.fps));
  const renderer = await createFrameRenderer(opts.node, opts.width, opts.height, { signal: opts.signal });
  const canvas = document.createElement("canvas");
  canvas.width = opts.outW;
  canvas.height = opts.outH;
  try {
    for (let i = 0; i < total; i++) {
      if (opts.signal.aborted) throw new ExportCancelled();
      await renderer.frame((i * 1000) / opts.fps, canvas);
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.82));
      if (!blob) throw new Error("Preview frame failed");
      opts.onFrame(blob, i, total);
    }
  } finally {
    renderer.dispose();
  }
}
