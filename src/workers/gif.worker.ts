/// <reference lib="webworker" />
/**
 * GIF encoder worker (gifenc). Receives one RGBA frame at a time, quantises it to
 * its own 256-colour palette and appends it, so the main thread stays responsive
 * and only the compressed GIF is kept in memory.
 */
import { GIFEncoder, applyPalette, quantize, type Encoder } from "gifenc";

export type GifRequest =
  | { type: "frame"; data: ArrayBuffer; width: number; height: number; delay: number }
  | { type: "finish" };
export type GifResponse = { type: "ack" } | { type: "done"; bytes: ArrayBuffer } | { type: "error"; message: string };

let enc: Encoder | null = null;

self.onmessage = (e: MessageEvent<GifRequest>) => {
  try {
    const msg = e.data;
    if (msg.type === "frame") {
      enc ??= GIFEncoder();
      const rgba = new Uint8ClampedArray(msg.data);
      const palette = quantize(rgba, 256, { format: "rgb565" });
      const index = applyPalette(rgba, palette, "rgb565");
      enc.writeFrame(index, msg.width, msg.height, { palette, delay: msg.delay, repeat: 0 });
      (self as unknown as Worker).postMessage({ type: "ack" } satisfies GifResponse);
    } else {
      if (!enc) throw new Error("No frames");
      enc.finish();
      const out = enc.bytes();
      const buf = out.buffer as ArrayBuffer;
      enc = null;
      (self as unknown as Worker).postMessage({ type: "done", bytes: buf } satisfies GifResponse, [buf]);
    }
  } catch (err) {
    (self as unknown as Worker).postMessage({ type: "error", message: (err as Error).message } satisfies GifResponse);
  }
};
