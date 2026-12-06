import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { loadDemo, trackErrors } from "./helpers";

/**
 * Share studio: real exports, verified by inspecting the generated files
 * (container structure in Node, and ffprobe when it is installed / FFPROBE is set).
 */

const OUT = path.join("test-results", "exports");

function probe(file: string) {
  const bin = process.env.FFPROBE ?? "ffprobe";
  const r = spawnSync(bin, ["-v", "error", "-count_frames", "-show_entries", "stream=codec_name,width,height,nb_read_frames,r_frame_rate:format=format_name,duration", "-of", "json", file], { encoding: "utf8" });
  if (r.error || r.status !== 0) return null;
  return JSON.parse(r.stdout) as { streams: { codec_name: string; width: number; height: number; nb_read_frames: string; r_frame_rate: string }[]; format: { format_name: string; duration: string } };
}

async function openStudio(page: Page) {
  await page.getByRole("button", { name: "Share this slide" }).click();
  await expect(page.getByRole("dialog", { name: /share your moment/i })).toBeVisible();
}

async function exportFile(page: Page, button: RegExp, name: string) {
  const dl = page.waitForEvent("download", { timeout: 240_000 });
  await page.getByRole("dialog").getByRole("button", { name: button }).click();
  const file = await dl;
  expect(file.suggestedFilename()).toBe(name);
  const to = path.join(OUT, file.suggestedFilename());
  await file.saveAs(to);
  return { to, bytes: readFileSync(to) };
}

test("share studio: PNG, MP4, WebM and GIF exports are real, decodable files", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "WebCodecs export test runs in Chrome");
  test.setTimeout(600_000);
  const errors = trackErrors(page);
  await loadDemo(page);
  await openStudio(page);

  // The story is paused behind the modal and keeps its position.
  const region = page.getByRole("region", { name: /slide 1 of/ });
  await expect(region).toBeAttached();

  // PHOTO — 1:1 post composition
  await page.getByRole("dialog").getByRole("button", { name: /^1:1/ }).click();
  const png = await exportFile(page, /Download photo/i, "scrollback-2026-intro.png");
  expect(png.bytes.subarray(1, 4).toString()).toBe("PNG");
  expect(png.bytes.readUInt32BE(16)).toBe(1080);
  expect(png.bytes.readUInt32BE(20)).toBe(1080);
  await expect(page.getByRole("dialog").getByText(/Saved scrollback-2026-intro\.png/)).toBeVisible();

  // ANIMATION — 9:16, Standard quality
  await page.getByRole("dialog").getByRole("button", { name: /^9:16/ }).click();
  await page.getByRole("dialog").getByRole("radio", { name: /Animation/ }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: /Colour & quality/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Standard/ }).click();

  // MP4 (H.264) — only if this browser can encode it
  const mp4Btn = page.getByRole("dialog").getByRole("button", { name: "MP4", exact: true });
  if (await mp4Btn.isEnabled()) {
    await mp4Btn.click();
    const mp4 = await exportFile(page, /Download video/i, "scrollback-2026-intro.mp4");
    const head = mp4.bytes.subarray(0, 4096).toString("latin1");
    expect(head.slice(4, 8)).toBe("ftyp");
    expect(head).toContain("avcC"); // H.264, not a renamed WebM
    expect(head.indexOf("moov")).toBeLessThan(mp4.bytes.toString("latin1").indexOf("mdat")); // fast start
    const p = probe(mp4.to);
    if (p) {
      expect(p.streams[0].codec_name).toBe("h264");
      expect([p.streams[0].width, p.streams[0].height]).toEqual([720, 1280]);
      expect(p.streams[0].r_frame_rate).toBe("30/1");
      expect(Number(p.streams[0].nb_read_frames)).toBeGreaterThan(150);
      expect(Number(p.format.duration)).toBeGreaterThan(5);
    }
  }

  // WebM (VP9/VP8)
  const webmBtn = page.getByRole("dialog").getByRole("button", { name: "WebM", exact: true });
  if (await webmBtn.isEnabled()) {
    await webmBtn.click();
    const webm = await exportFile(page, /Download video/i, "scrollback-2026-intro.webm");
    expect(webm.bytes.readUInt32BE(0)).toBe(0x1a45dfa3); // EBML
    const p = probe(webm.to);
    if (p) {
      expect(p.streams[0].codec_name).toMatch(/vp9|vp8/);
      expect(Number(p.streams[0].nb_read_frames)).toBeGreaterThan(150);
    }
  }

  // GIF — always available
  await page.getByRole("dialog").getByRole("button", { name: "GIF", exact: true }).click();
  const gif = await exportFile(page, /Download GIF/i, "scrollback-2026-intro.gif");
  expect(gif.bytes.subarray(0, 6).toString()).toBe("GIF89a");
  expect(gif.bytes.readUInt16LE(6)).toBe(360);
  expect(gif.bytes.readUInt16LE(8)).toBe(640);
  expect(gif.bytes.includes(Buffer.from("NETSCAPE2.0"))).toBe(true); // loops
  let frames = 0;
  for (let i = 0; i < gif.bytes.length - 2; i++) if (gif.bytes[i] === 0x21 && gif.bytes[i + 1] === 0xf9 && gif.bytes[i + 2] === 0x04) frames++;
  expect(frames).toBeGreaterThan(60);

  // Closing returns to the same slide.
  await page.getByRole("dialog").getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("region", { name: /slide 1 of/ })).toBeVisible();

  expect(errors).toEqual([]);
});
