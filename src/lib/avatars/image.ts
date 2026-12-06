"use client";
/**
 * Image validation + normalisation. Every avatar is decoded, centre-cropped and
 * re-encoded to a small same-origin data URL. That validates it really is an
 * image, strips metadata, and means it can never taint an export canvas.
 */
const MAX_INPUT = 8 * 1024 ** 2;
const OK_TYPES = /^image\/(jpeg|png|webp|gif|avif)$/;

async function decode(blob: Blob): Promise<{ w: number; h: number; draw: (ctx: CanvasRenderingContext2D, sx: number, sy: number, s: number, size: number) => void; close: () => void }> {
  if (typeof createImageBitmap === "function") {
    const bmp = await createImageBitmap(blob);
    return { w: bmp.width, h: bmp.height, draw: (c, sx, sy, s, size) => c.drawImage(bmp, sx, sy, s, s, 0, 0, size, size), close: () => bmp.close() };
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return { w: img.naturalWidth, h: img.naturalHeight, draw: (c, sx, sy, s, size) => c.drawImage(img, sx, sy, s, s, 0, 0, size, size), close: () => {} };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Returns a square JPEG data URL, or throws if the blob isn't a usable image. */
export async function toAvatarDataUrl(blob: Blob, size = 360): Promise<string> {
  if (blob.size === 0 || blob.size > MAX_INPUT) throw new Error("bad-size");
  if (blob.type && !OK_TYPES.test(blob.type)) throw new Error("bad-type");
  const img = await decode(blob);
  try {
    if (img.w < 16 || img.h < 16) throw new Error("too-small");
    const s = Math.min(img.w, img.h);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no-canvas");
    ctx.imageSmoothingQuality = "high";
    img.draw(ctx, (img.w - s) / 2, (img.h - s) / 2, s, size);
    return canvas.toDataURL("image/jpeg", 0.88);
  } finally {
    img.close();
  }
}

export function bytesToBlob(data: Uint8Array, type: string): Blob {
  return new Blob([data.slice().buffer as ArrayBuffer], { type });
}
