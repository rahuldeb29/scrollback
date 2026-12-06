/**
 * Export compositions. The 9:16 story is the original 1080×1920 artwork. Portrait
 * (4:5) and square (1:1) posts are not stretched or cropped: the full story is set
 * as a framed poster inside a designed layout, with the story title and branding
 * in the remaining space, inside safe margins.
 */
import type { ReactNode } from "react";
import { C, Grain, Logo, Ribbon, Starburst } from "../graphics/art";

export const RATIOS = {
  story: { w: 1080, h: 1920, label: "Story", ratio: "9:16", hint: "Instagram Story" },
  portrait: { w: 1080, h: 1350, label: "Portrait", ratio: "4:5", hint: "Feed post" },
  square: { w: 1080, h: 1080, label: "Square", ratio: "1:1", hint: "Square post" },
} as const;
export type RatioId = keyof typeof RATIOS;

export const BACKDROPS = {
  original: { label: "Story colour", bg: null, fg: null },
  ink: { label: "Ink", bg: C.ink, fg: "#FFFFFF" },
  acid: { label: "Acid", bg: C.acid, fg: C.ink },
  violet: { label: "Violet", bg: C.violet, fg: "#FFFFFF" },
  cream: { label: "Cream", bg: C.cream, fg: C.ink },
} as const;
export type BackdropId = keyof typeof BACKDROPS;

function lum(hex: string) {
  const h = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

export function ExportComposition({ ratio, backdrop = "original", bg, title, year, children }: { ratio: RatioId; backdrop?: BackdropId; bg: string; title: string; year: number; children: ReactNode }) {
  const { w, h } = RATIOS[ratio];
  if (ratio === "story") return <div style={{ position: "absolute", inset: 0, width: w, height: h }}>{children}</div>;

  const B = BACKDROPS[backdrop];
  // A backdrop that matches the story's own colour would swallow the frame: use ink instead.
  const base = B.bg ?? (lum(bg) > 140 ? C.ink : C.cream);
  const fg = B.fg ?? (lum(base) > 140 ? C.ink : "#FFFFFF");
  const accent = base === C.acid ? C.pink : C.acid;
  const m = 70;
  const s = (h - m * 2) / 1920;
  const fw = Math.round(1080 * s);
  const colX = m + fw + 56;
  const colW = w - colX - 60;
  const vertical = colW < 300;
  const titleSize = vertical ? Math.min(150, (h - 320) / Math.max(6, title.length) * 1.6) : Math.min(120, (colW / Math.max(...title.split(" ").map((x) => x.length), 4)) * 1.65);

  return (
    <div style={{ position: "absolute", inset: 0, width: w, height: h, background: base, color: fg, overflow: "hidden" }}>
      <Starburst className="absolute" style={{ left: -170, top: -170, width: 480, height: 480, opacity: 0.9 }} points={18} inner={0.7} fill={accent} />
      <Ribbon className="absolute" style={{ right: -260, bottom: -260, width: 700, transform: "rotate(-14deg)" }} variant={1} />
      {/* The story itself, framed */}
      <div
        style={{
          position: "absolute",
          left: m,
          top: m,
          width: fw,
          height: h - m * 2,
          borderRadius: 34,
          border: `6px solid ${C.ink}`,
          boxShadow: `14px 14px 0 ${accent === C.acid ? C.ink : C.ink}`,
          overflow: "hidden",
          background: bg,
          transform: "rotate(-1.5deg)",
        }}
      >
        <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, transform: `scale(${s})`, transformOrigin: "0 0" }}>{children}</div>
      </div>
      {/* Title + branding column */}
      <div style={{ position: "absolute", left: colX, top: m + 10, width: colW, bottom: m + 10, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        <div className="font-grotesk" style={{ fontSize: 28, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.04em", opacity: 0.85 }}>
          {year} Wrapped
        </div>
        <div
          className="poster"
          style={{
            fontSize: titleSize,
            lineHeight: 0.88,
            ...(vertical ? { writingMode: "vertical-rl", transform: "rotate(180deg)", alignSelf: "center", maxHeight: h - 320 } : {}),
            overflowWrap: "anywhere",
          }}
        >
          {title}
        </div>
        <div className="font-grotesk" style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 30, fontWeight: 800 }}>
          <Logo className="shrink-0" style={{ width: 40, height: 40 }} />
          {!vertical && <span>Scrollback</span>}
        </div>
      </div>
      <Grain opacity={0.12} />
    </div>
  );
}
