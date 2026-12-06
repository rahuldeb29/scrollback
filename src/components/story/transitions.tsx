"use client";
/**
 * Slide transition system. Each transition is a pure function of progress
 * `v` (0→1, already eased) that styles the incoming layer, the outgoing layer
 * and an optional overlay. Styles are written straight to the DOM every frame,
 * so React never re-renders during a transition.
 */
import type { CSSProperties } from "react";

export type TransitionKind =
  | "circle"
  | "diagonal"
  | "starburst"
  | "rotate"
  | "liquid"
  | "split"
  | "shutter"
  | "type"
  | "zoom"
  | "pixel"
  | "fold"
  | "spiral"
  | "fade";

export interface TransitionCtx {
  /** Wipe origin in % of the card. */
  x: number;
  y: number;
  dir: number;
  /** Incoming background colour and title (for the typographic wipe). */
  bg: string;
  title: string;
}

type Style = Partial<Pick<CSSStyleDeclaration, "clipPath" | "transform" | "filter" | "opacity" | "transformOrigin">>;

export interface TransitionDef {
  duration: number;
  /** Fraction of the duration after which the incoming slide is visible enough for its content to start. */
  revealAt: number;
  /** Outgoing layer drawn above the incoming one (zoom-through / fold). */
  outOnTop?: boolean;
  inStyle?: (v: number, c: TransitionCtx) => Style;
  outStyle?: (v: number, c: TransitionCtx) => Style;
  overlay?: "bars" | "pixels" | "band" | "star";
}

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const seg = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
const sink = (v: number, s = 0.08): Style => ({ transform: `scale(${1 - s * v})`, filter: `brightness(${1 - 0.45 * v})` });

function starPolygon(r: number, rot: number, points = 14, inner = 0.62) {
  const pts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const rr = i % 2 ? r * inner : r;
    const a = (Math.PI * i) / points + rot - Math.PI / 2;
    // Correct for the 9:16 card so the star stays a star.
    pts.push(`${(50 + rr * Math.cos(a)).toFixed(2)}% ${(50 + rr * Math.sin(a) * (9 / 16)).toFixed(2)}%`);
  }
  return `polygon(${pts.join(",")})`;
}

function liquidPolygon(v: number) {
  const base = 112 - v * 140;
  const amp = 7 * Math.sin(Math.PI * v);
  const pts: string[] = [];
  const N = 18;
  for (let i = 0; i <= N; i++) {
    const x = (i / N) * 100;
    const y = base + Math.sin((i / N) * Math.PI * 2.4 + v * 9) * amp + Math.sin((i / N) * Math.PI * 5 - v * 6) * amp * 0.4;
    pts.push(`${x.toFixed(1)}% ${y.toFixed(1)}%`);
  }
  return `polygon(${pts.join(",")},100% 130%,0% 130%)`;
}

export const TRANSITIONS: Record<TransitionKind, TransitionDef> = {
  circle: {
    duration: 0.85,
    revealAt: 0.3,
    inStyle: (v, c) => ({ clipPath: `circle(${(v * 165).toFixed(2)}% at ${c.x}% ${c.y}%)` }),
    outStyle: (v, c) => ({ transform: `translateX(${-c.dir * 5 * v}%) scale(${1 - 0.1 * v}) rotate(${-c.dir * 3 * v}deg)`, filter: `brightness(${1 - 0.45 * v})` }),
  },
  diagonal: {
    duration: 0.8,
    revealAt: 0.35,
    inStyle: (v, c) => {
      const s = v * 210;
      const p = (x: number) => (c.dir > 0 ? x : 100 - x);
      return { clipPath: `polygon(${p(0)}% 0%, ${p(s)}% 0%, ${p(s - 110)}% 100%, ${p(0)}% 100%)` };
    },
    outStyle: (v, c) => ({ transform: `translateX(${-c.dir * 12 * v}%)`, filter: `brightness(${1 - 0.4 * v})` }),
  },
  starburst: {
    duration: 0.95,
    revealAt: 0.3,
    inStyle: (v) => ({ clipPath: starPolygon(v * 240, v * 1.4) }),
    outStyle: (v) => sink(v, 0.12),
  },
  rotate: {
    duration: 0.9,
    revealAt: 0.45,
    inStyle: (v, c) => ({ transformOrigin: c.dir > 0 ? "0% 50%" : "100% 50%", transform: `perspective(1600px) translateX(${c.dir * (1 - v) * 100}%) rotateY(${c.dir * (1 - v) * 80}deg)` }),
    outStyle: (v, c) => ({ transformOrigin: c.dir > 0 ? "100% 50%" : "0% 50%", transform: `perspective(1600px) translateX(${-c.dir * v * 100}%) rotateY(${-c.dir * v * 80}deg)`, filter: `brightness(${1 - 0.6 * v})` }),
  },
  liquid: {
    duration: 1,
    revealAt: 0.4,
    inStyle: (v) => ({ clipPath: liquidPolygon(v) }),
    outStyle: (v) => ({ transform: `translateY(${-6 * v}%) scale(${1 - 0.05 * v})`, filter: `brightness(${1 - 0.4 * v})` }),
  },
  split: {
    duration: 0.8,
    revealAt: 0.35,
    inStyle: (v) => ({ clipPath: `inset(${((1 - v) * 50).toFixed(2)}% 0% ${((1 - v) * 50).toFixed(2)}% 0%)`, transform: `scaleY(${1.15 - 0.15 * v})` }),
    outStyle: (v) => ({ transform: `scaleX(${1 + 0.15 * v})`, filter: `brightness(${1 - 0.5 * v})` }),
  },
  shutter: {
    duration: 1,
    revealAt: 0.55,
    overlay: "bars",
    inStyle: (v) => ({ opacity: v >= 0.5 ? "1" : "0" }),
    outStyle: (v) => ({ transform: `translateY(${4 * v}%)` }),
  },
  type: {
    duration: 1,
    revealAt: 0.45,
    overlay: "band",
    inStyle: (v) => ({ clipPath: `inset(0% 0% 0% ${Math.max(0, 110 - v * 170 + 55).toFixed(2)}%)` }),
    outStyle: (v) => ({ transform: `translateX(${-10 * v}%)`, filter: `brightness(${1 - 0.3 * v})` }),
  },
  zoom: {
    duration: 1,
    revealAt: 0.5,
    outOnTop: true,
    overlay: "star",
    inStyle: (v) => {
      const t = seg(v, 0.45, 1);
      return { opacity: v >= 0.45 ? "1" : "0", transform: `scale(${1.18 - 0.18 * t}) rotate(${(1 - t) * -6}deg)` };
    },
    outStyle: (v) => {
      const t = seg(v, 0, 0.55);
      return { transform: `scale(${1 + 1.4 * t * t})`, opacity: String(1 - seg(v, 0.35, 0.55)) };
    },
  },
  pixel: {
    duration: 1,
    revealAt: 0.55,
    overlay: "pixels",
    inStyle: (v) => ({ opacity: v >= 0.52 ? "1" : "0" }),
  },
  fold: {
    duration: 0.95,
    revealAt: 0.25,
    outOnTop: true,
    inStyle: (v) => ({ transform: `scale(${0.9 + 0.1 * v})`, filter: `brightness(${0.55 + 0.45 * v})` }),
    outStyle: (v) => ({ transformOrigin: "50% 0%", transform: `perspective(1400px) rotateX(${v * 100}deg)`, filter: `brightness(${1 - 0.55 * v})`, opacity: v > 0.92 ? "0" : "1" }),
  },
  spiral: {
    duration: 1,
    revealAt: 0.35,
    inStyle: (v) => ({ clipPath: `circle(${(v * 125).toFixed(2)}% at 50% 50%)`, transform: `rotate(${(1 - v) * -220}deg) scale(${0.35 + 0.65 * v})` }),
    outStyle: (v) => ({ transform: `rotate(${v * 35}deg) scale(${1 + 0.25 * v})`, filter: `brightness(${1 - 0.5 * v})` }),
  },
  fade: {
    duration: 0.3,
    revealAt: 0,
    inStyle: (v) => ({ opacity: String(v) }),
  },
};

export function applyStyle(el: HTMLElement | null, s: Style | undefined) {
  if (!el) return;
  el.style.clipPath = s?.clipPath ?? "";
  el.style.transform = s?.transform ?? "";
  el.style.filter = s?.filter ?? "";
  el.style.opacity = s?.opacity ?? "";
  el.style.transformOrigin = s?.transformOrigin ?? "";
}

// ───────────────────────── Overlays ─────────────────────────

const BARS = 6;
const COLS = 7;
const ROWS = 12;
const rand = (i: number) => {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};

export function isLight(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return false;
  const n = parseInt(m[1], 16);
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 140;
}

/** Overlay markup for a transition. Animated by `applyOverlay`. */
export function Overlay({ kind, ctx }: { kind: TransitionDef["overlay"]; ctx: TransitionCtx }) {
  if (!kind) return null;
  const base: CSSProperties = { position: "absolute", inset: 0, zIndex: 5, pointerEvents: "none", overflow: "hidden" };
  const ink = isLight(ctx.bg) ? "#141019" : "#E5FF32";
  if (kind === "bars")
    return (
      <div style={base} data-overlay="bars">
        {Array.from({ length: BARS }, (_, i) => (
          <div key={i} data-i={i} style={{ position: "absolute", top: 0, bottom: 0, left: `${(i * 100) / BARS}%`, width: `${100 / BARS + 0.3}%`, background: i % 2 ? ctx.bg : ink, transform: "translateY(-101%)" }} />
        ))}
      </div>
    );
  if (kind === "pixels")
    return (
      <div style={{ ...base, display: "grid", gridTemplateColumns: `repeat(${COLS}, 1fr)`, gridTemplateRows: `repeat(${ROWS}, 1fr)` }} data-overlay="pixels">
        {Array.from({ length: COLS * ROWS }, (_, i) => (
          <div key={i} data-i={i} style={{ background: i % 5 === 0 ? ink : ctx.bg, transform: "scale(0)", margin: "-0.5px" }} />
        ))}
      </div>
    );
  if (kind === "band")
    return (
      <div style={{ ...base, containerType: "size" }} data-overlay="band">
        <div data-band style={{ position: "absolute", top: "-5%", bottom: "-5%", left: 0, width: "55%", background: ink, transform: "translateX(200%)", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
          <span
            style={{ writingMode: "vertical-rl", transform: "rotate(180deg)", color: ctx.bg, fontFamily: "var(--font-barlow), sans-serif", fontWeight: 900, fontStyle: "italic", textTransform: "uppercase", fontSize: "44cqw", lineHeight: 0.82, whiteSpace: "nowrap", letterSpacing: "-0.02em" }}
          >
            {ctx.title}
          </span>
        </div>
      </div>
    );
  // star
  return (
    <div style={{ ...base, display: "flex", alignItems: "center", justifyContent: "center" }} data-overlay="star">
      <svg data-star viewBox="-3 -3 106 106" style={{ width: "30%", aspectRatio: "1", transform: "scale(0)", overflow: "visible" }}>
        <path
          d={(() => {
            const pts: string[] = [];
            for (let i = 0; i < 32; i++) {
              const r = i % 2 ? 31 : 50;
              const a = (Math.PI * i) / 16 - Math.PI / 2;
              pts.push(`${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`);
            }
            return `M${pts.join("L")}Z`;
          })()}
          fill={ctx.bg}
          stroke="#141019"
          strokeWidth="1.2"
        />
      </svg>
    </div>
  );
}

export function applyOverlay(root: HTMLElement | null, kind: TransitionDef["overlay"], v: number) {
  if (!root || !kind) return;
  if (kind === "bars") {
    root.querySelectorAll<HTMLElement>("[data-i]").forEach((el) => {
      const i = Number(el.dataset.i);
      const a = seg(v, i * 0.04, i * 0.04 + 0.32);
      const b = seg(v, 0.52 + i * 0.04, 0.52 + i * 0.04 + 0.3);
      el.style.transform = `translateY(${(-101 + a * 101 + b * 101).toFixed(2)}%)`;
    });
  } else if (kind === "pixels") {
    root.querySelectorAll<HTMLElement>("[data-i]").forEach((el) => {
      const r = rand(Number(el.dataset.i));
      const a = seg(v, r * 0.38, r * 0.38 + 0.14);
      const b = seg(v, 0.55 + r * 0.32, 0.55 + r * 0.32 + 0.12);
      el.style.transform = `scale(${(a * (1 - b) * 1.04).toFixed(3)})`;
    });
  } else if (kind === "band") {
    const band = root.querySelector<HTMLElement>("[data-band]");
    if (band) band.style.transform = `translateX(${((110 - v * 170) / 55) * 100}%)`;
  } else if (kind === "star") {
    const star = root.querySelector<HTMLElement>("[data-star]");
    if (star) {
      const t = seg(v, 0.05, 0.6);
      star.style.transform = `scale(${(t * t * 9).toFixed(3)}) rotate(${t * 140}deg)`;
      star.style.opacity = String(1 - seg(v, 0.62, 0.8));
    }
  }
}

/**
 * Wrapped's choreography: which transition leads into each slide. Chosen to
 * complement the artwork on both sides (e.g. the #1 creator zooms out of the
 * ranking, the meme reveal shatters in as pixels).
 */
export const WRAPPED_TRANSITIONS: Record<string, TransitionKind> = {
  rewind: "spiral",
  time: "liquid",
  likes: "starburst",
  reels: "shutter",
  creators: "type",
  favourite: "zoom",
  bestie: "circle",
  top5: "diagonal",
  emoji: "starburst",
  afterhours: "fold",
  activity: "pixel",
  collector: "split",
  maincharacter: "rotate",
  social: "diagonal",
  dealer: "shutter",
  yapper: "liquid",
  meme: "type",
  archetype: "spiral",
  recap: "zoom",
  outro: "circle",
};

export const FRIEND_TRANSITIONS: Record<string, TransitionKind> = {
  "f-total": "starburst",
  "f-split": "diagonal",
  "f-busiest": "fold",
  "f-streak": "liquid",
  "f-emoji": "starburst",
  "f-reels": "shutter",
  "f-media": "rotate",
  "f-reply": "spiral",
  "f-month": "pixel",
  "f-recap": "zoom",
  outro: "circle",
};
