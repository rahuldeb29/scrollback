import { describe, expect, it } from "vitest";
import { subsetFontCSS, VirtualClock } from "@/lib/export/engine";
import { exportDuration, REVEAL } from "@/components/story/timing";

describe("VirtualClock", () => {
  it("fires timers only when time is advanced, in time order", () => {
    const c = new VirtualClock();
    const log: string[] = [];
    c.setTimeout(() => log.push("b@300"), 300);
    c.setTimeout(() => log.push("a@100"), 100);
    expect(log).toEqual([]);
    c.advance(99);
    expect(log).toEqual([]);
    c.advance(350);
    expect(log).toEqual(["a@100", "b@300"]);
    expect(c.now).toBe(350);
  });

  it("runs timers scheduled by timers within the same advance, relative to their fire time", () => {
    const c = new VirtualClock();
    const at: number[] = [];
    c.setTimeout(() => {
      at.push(c.now);
      c.setTimeout(() => at.push(c.now), 100);
    }, 100);
    c.advance(1000);
    expect(at).toEqual([100, 200]);
  });

  it("honours clearTimeout and is deterministic across runs", () => {
    const run = () => {
      const c = new VirtualClock();
      const out: number[] = [];
      const id = c.setTimeout(() => out.push(1), 50);
      c.setTimeout(() => out.push(2), 60);
      c.clearTimeout(id);
      for (let t = 0; t <= 100; t += 33) c.advance(t);
      return out;
    };
    expect(run()).toEqual([2]);
    expect(run()).toEqual(run());
  });
});

describe("exportDuration", () => {
  it("covers the reveal plus reading time, within 6–15 s", () => {
    for (const id of [...Object.keys(REVEAL), "creators", "f-recap", "unknown"]) {
      const d = exportDuration(id);
      expect(d).toBeGreaterThanOrEqual(6);
      expect(d).toBeLessThanOrEqual(15);
      expect(d).toBeGreaterThan(REVEAL[id] ?? 0);
    }
  });
});

describe("subsetFontCSS", () => {
  const css = [
    "@font-face{font-family:A;src:url(data:a);unicode-range:U+0000-00FF,U+2018-201D}",
    "@font-face{font-family:A;src:url(data:b);unicode-range:U+0100-024F}",
    "@font-face{font-family:A;src:url(data:c);unicode-range:U+0400-04FF}",
    "@font-face{font-family:B;src:url(data:d)}",
  ].join("\n");

  it("keeps faces covering used characters and faces without a range", () => {
    const out = subsetFontCSS(css, "Hello “there”");
    expect(out).toContain("data:a");
    expect(out).toContain("data:d");
    expect(out).not.toContain("data:b");
    expect(out).not.toContain("data:c");
  });

  it("keeps extended subsets when their characters appear", () => {
    expect(subsetFontCSS(css, "Łódź")).toContain("data:b");
    expect(subsetFontCSS(css, "Привет")).toContain("data:c");
  });
});
