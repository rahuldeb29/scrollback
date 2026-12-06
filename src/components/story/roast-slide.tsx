"use client";
/**
 * Roast story: an animated 1080×1920 story version of a roast, so "Roast my
 * Instagram" can be shared as a photo or as a real animation like every other story.
 */
import type { StoryData } from "@/lib/story";
import type { Roast } from "@/lib/roast";
import { C, Starburst, Waves } from "../graphics/art";
import { Pop, RevealLines, Rise, Spin, Float } from "./primitives";
import { Shell } from "./shell";

const TONE: Record<Roast["tone"], { label: string; bg: string; badge: string }> = {
  wholesome: { label: "Wholesome roast", bg: C.lav, badge: C.cream },
  funny: { label: "Funny roast", bg: C.acid, badge: C.pink },
  savage: { label: "Savage roast", bg: C.pink, badge: C.acid },
};

export const roastBg = (r: Roast) => TONE[r.tone].bg;

/** Split a line into short rows for the masked reveal. */
function rows(text: string, max = 16): string[] {
  const out: string[] = [];
  let cur = "";
  for (const w of text.split(/\s+/)) {
    if (cur && (cur + " " + w).length > max) {
      out.push(cur);
      cur = w;
    } else cur = cur ? `${cur} ${w}` : w;
  }
  if (cur) out.push(cur);
  return out;
}

export function RoastSlide({ d, roast }: { d: StoryData; roast: Roast }) {
  const t = TONE[roast.tone];
  const lines = rows(`“${roast.line}”`, roast.line.length > 90 ? 20 : 16);
  const size = Math.min(92, 1500 / Math.max(lines.length * 1.6, 8));
  const statSize = Math.min(260, 1500 / Math.max(roast.stat.length, 4));
  return (
    <Shell bg={t.bg} d={d} label="Roast my Instagram">
      <Spin className="absolute -right-[180px] -top-[140px] h-[620px] w-[620px]" dur={30}>
        <Starburst className="h-full w-full" fill={C.ink} points={22} inner={0.78} />
      </Spin>
      <Float className="absolute -left-[120px] top-[1500px]" amp={18} dur={6}>
        <Waves className="h-[300px] w-[900px] opacity-80" />
      </Float>
      <Pop className="absolute left-[80px] top-[260px]" rotate={-4} delay={0.2}>
        <div className="rounded-full border-[6px] border-ink px-[34px] py-[12px] font-grotesk text-[40px] font-extrabold uppercase text-ink" style={{ background: t.badge }}>
          🔥 {t.label}
        </div>
      </Pop>
      <Pop className="absolute left-[80px] top-[420px]" rotate={-2} delay={0.7}>
        <div className="poster leading-[0.85] text-ink" style={{ fontSize: statSize }}>
          {roast.stat}
        </div>
      </Pop>
      <Rise className="absolute left-[86px] right-[80px] font-grotesk text-[44px] font-extrabold uppercase text-ink" style={{ top: 460 + statSize }} delay={1.1}>
        {roast.label}
      </Rise>
      <div className="absolute left-[80px] right-[60px]" style={{ top: 560 + statSize + 60 }}>
        <RevealLines lineClassName="font-grotesk font-extrabold leading-[1.02] text-ink" lines={lines.map((l, i) => <span key={i} style={{ fontSize: size }}>{l}</span>)} delay={1.7} />
      </div>
    </Shell>
  );
}
