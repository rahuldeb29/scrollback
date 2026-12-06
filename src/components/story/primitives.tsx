"use client";
/**
 * Slide primitives. Slides are designed at a fixed 1080×1920 "poster" size and
 * scaled to fit, so the on-screen story and exported PNG are the same artwork.
 * In static mode (exports) every animation renders its final state.
 */
import { animate, motion, useReducedMotion } from "motion/react";
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

export const StaticContext = createContext(false);

/**
 * The clock story choreography runs on. Live playback uses real timers; the export
 * engine swaps in a virtual clock so every frame can be rendered at an exact time,
 * and forces full motion (an explicit export of the original animation).
 */
export interface StoryClock {
  setTimeout(cb: () => void, ms: number): number;
  clearTimeout(id: number): void;
  /** Ignore prefers-reduced-motion (export renders the original animation). */
  forceMotion: boolean;
}
const realClock: StoryClock = {
  setTimeout: (cb, ms) => window.setTimeout(cb, ms),
  clearTimeout: (id) => window.clearTimeout(id),
  forceMotion: false,
};
export const StoryClockContext = createContext<StoryClock>(realClock);
export const useStoryClock = () => useContext(StoryClockContext);
/** prefers-reduced-motion, unless an export is rendering the original animation. */
export function useStoryReducedMotion(): boolean {
  const os = useReducedMotion();
  return useContext(StoryClockContext).forceMotion ? false : !!os;
}
export const useStatic = () => useContext(StaticContext);
/** Seconds added to every entrance delay, so content lands after the slide transition. */
export const EnterDelayContext = createContext(0);
const useEnter = () => useContext(EnterDelayContext);
/** Snappy "poster" easing: fast out, long soft settle. */
export const EASE_OUT = [0.16, 1, 0.3, 1] as const;

const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Scales a fixed-size design to the width/height of its container. */
export function ScaledFrame({ width = 1080, height = 1920, children, className, fit = "contain" }: { width?: number; height?: number; children: ReactNode; className?: string; fit?: "contain" | "width" }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  useIso(() => {
    const el = ref.current;
    if (!el) return;
    // Layout size (offsetWidth/Height) is unaffected by CSS transforms, so a slide that is
    // mid-transition (scaled, rotated in 3D) still measures at its real size.
    const update = () => {
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      if (!w) return;
      setScale(fit === "width" ? w / width : Math.min(w / width, h / height));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [width, height, fit]);
  return (
    <div ref={ref} className={`relative overflow-hidden ${className ?? ""}`} style={fit === "width" ? { aspectRatio: `${width} / ${height}` } : undefined}>
      <div
        className="absolute left-1/2 top-1/2"
        style={{ width, height, transform: `translate(-50%, -50%) scale(${scale})`, transformOrigin: "center", visibility: scale ? "visible" : "hidden" }}
      >
        {children}
      </div>
    </div>
  );
}

export function Rise({ children, delay = 0, y = 80, className, style }: { children: ReactNode; delay?: number; y?: number; className?: string; style?: CSSProperties }) {
  const st = useStatic();
  const off = useEnter();
  return (
    <motion.div
      className={className}
      style={style}
      initial={st ? false : { y, opacity: 0, scale: 0.97 }}
      animate={{ y: 0, opacity: 1, scale: 1 }}
      transition={{ delay: delay + off, y: { delay: delay + off, type: "spring", stiffness: 120, damping: 17, mass: 0.9 }, opacity: { delay: delay + off, duration: 0.45, ease: "easeOut" }, scale: { delay: delay + off, duration: 0.8, ease: EASE_OUT } }}
    >
      {children}
    </motion.div>
  );
}

export function Pop({ children, delay = 0, rotate = 0, className, style }: { children: ReactNode; delay?: number; rotate?: number; className?: string; style?: CSSProperties }) {
  const st = useStatic();
  const off = useEnter();
  return (
    <motion.div
      className={className}
      style={style}
      initial={st ? false : { scale: 0.2, rotate: rotate - 25, opacity: 0 }}
      animate={{ scale: 1, rotate, opacity: 1 }}
      transition={{ delay: delay + off, type: "spring", stiffness: 210, damping: 13, opacity: { delay: delay + off, duration: 0.25 } }}
    >
      {children}
    </motion.div>
  );
}

/** Masked text reveal: each line slides up from behind a clip. */
export function RevealLines({ lines, className, delay = 0, lineClassName }: { lines: ReactNode[]; className?: string; delay?: number; lineClassName?: string }) {
  const st = useStatic();
  const off = useEnter();
  return (
    <div className={className}>
      {lines.map((l, i) => (
        <div key={i} className="overflow-hidden pb-[0.06em] pr-[0.08em]">
          <motion.div
            className={lineClassName}
            style={{ transformOrigin: "0% 100%" }}
            initial={st ? false : { y: "115%", rotate: 7, skewX: -8 }}
            animate={{ y: "0%", rotate: 0, skewX: 0 }}
            transition={{ delay: delay + off + i * 0.09, duration: 0.95, ease: EASE_OUT }}
          >
            {l}
          </motion.div>
        </div>
      ))}
    </div>
  );
}

export function Counter({ value, duration = 1.6, decimals = 0, className }: { value: number; duration?: number; decimals?: number; className?: string }) {
  const st = useStatic();
  const off = useEnter();
  const reduce = useStoryReducedMotion();
  const clock = useStoryClock();
  const [v, setV] = useState(st || reduce ? value : 0);
  const still = st || reduce;
  useEffect(() => {
    if (still) return;
    const c = animate(0, value, { delay: off, duration, ease: [0.12, 0.9, 0.2, 1], onUpdate: setV });
    // Animation frames don't run in background tabs; make sure the real number still shows.
    const t = clock.setTimeout(() => setV(value), (off + duration) * 1000 + 250);
    return () => {
      c.stop();
      clock.clearTimeout(t);
    };
  }, [value, still, duration, off, clock]);
  const text = (still ? value : v).toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  if (still) return <span className={className}>{text}</span>;
  // A little "landing" punch when the count finishes.
  return (
    <motion.span
      className={`inline-block origin-bottom-left ${className ?? ""}`}
      initial={{ scale: 1 }}
      animate={{ scale: [1, 1.07, 0.985, 1] }}
      transition={{ delay: off + duration * 0.9, duration: 0.55, times: [0, 0.35, 0.7, 1], ease: "easeOut" }}
    >
      {text}
    </motion.span>
  );
}

export function Float({ children, className, style, amp = 14, dur = 5, delay = 0 }: { children: ReactNode; className?: string; style?: CSSProperties; amp?: number; dur?: number; delay?: number }) {
  const st = useStatic();
  return (
    <motion.div className={className} style={style} animate={st ? undefined : { y: [0, -amp, 0] }} transition={{ duration: dur, repeat: Infinity, ease: "easeInOut", delay }}>
      {children}
    </motion.div>
  );
}

export function Spin({ children, className, style, dur = 24 }: { children: ReactNode; className?: string; style?: CSSProperties; dur?: number }) {
  const st = useStatic();
  return (
    <motion.div className={className} style={style} animate={st ? undefined : { rotate: 360 }} transition={{ duration: dur, repeat: Infinity, ease: "linear" }}>
      {children}
    </motion.div>
  );
}

export const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

// ───────────────────────── Choreography helpers ─────────────────────────

/**
 * Timeline phases for multi-beat slides. Returns how many of the cue times (in
 * seconds, after the entrance delay) have passed. Static/skipped → all of them.
 */
export function usePhase(cues: number[]): number {
  const st = useStatic();
  const off = useEnter();
  const reduce = useStoryReducedMotion();
  const clock = useStoryClock();
  const [phase, setPhase] = useState(st || reduce ? cues.length : 0);
  const key = cues.join(",");
  useEffect(() => {
    if (st || reduce) return;
    const timers = key.split(",").map((c, i) => clock.setTimeout(() => setPhase((p) => Math.max(p, i + 1)), (off + Number(c)) * 1000));
    return () => timers.forEach((t) => clock.clearTimeout(t));
  }, [st, reduce, off, key, clock]);
  return st || reduce ? cues.length : phase;
}

/** Character-by-character kinetic type. */
export function Chars({
  text,
  className,
  style,
  delay = 0,
  stagger = 0.035,
  mode = "up",
}: {
  text: string;
  className?: string;
  style?: CSSProperties;
  delay?: number;
  stagger?: number;
  mode?: "up" | "elastic" | "spin" | "drop";
}) {
  const st = useStatic();
  const off = useEnter();
  const initial =
    mode === "elastic" ? { scaleY: 0, scaleX: 1.6, opacity: 0 } : mode === "spin" ? { rotate: -90, scale: 0, opacity: 0 } : mode === "drop" ? { y: "-120%", rotate: 12, opacity: 0 } : { y: "110%", opacity: 0 };
  return (
    <span className={className} style={style} aria-label={text}>
      {(() => {
        // Words stay unbroken; lines only wrap at spaces.
        let n = 0;
        return text.split(/(\s+)/).map((word, w) =>
          /^\s+$/.test(word) ? (
            " "
          ) : (
            <span key={w} aria-hidden className="inline-block whitespace-nowrap">
              {Array.from(word).map((ch) => {
                const i = n++;
                return (
                  <motion.span
                    key={i}
                    className="inline-block"
                    style={{ transformOrigin: "50% 100%" }}
                    initial={st ? false : initial}
                    animate={{ y: 0, scaleY: 1, scaleX: 1, rotate: 0, scale: 1, opacity: 1 }}
                    transition={{ delay: delay + off + i * stagger, type: "spring", stiffness: mode === "elastic" ? 260 : 200, damping: mode === "elastic" ? 9 : 16, opacity: { delay: delay + off + i * stagger, duration: 0.15 } }}
                  >
                    {ch}
                  </motion.span>
                );
              })}
            </span>
          ),
        );
      })()}
    </span>
  );
}

/** Slot-machine counter: each digit rolls into place. */
export function Roller({ value, className, delay = 0, duration = 1.6 }: { value: number; className?: string; delay?: number; duration?: number }) {
  const st = useStatic();
  const off = useEnter();
  const reduce = useStoryReducedMotion();
  const text = Math.round(value).toLocaleString("en-US");
  if (st || reduce) return <span className={className}>{text}</span>;
  let digitIndex = 0;
  return (
    <span className={`inline-flex ${className ?? ""}`} aria-label={text}>
      {Array.from(text).map((ch, i) => {
        if (!/\d/.test(ch))
          return (
            <span key={i} aria-hidden>
              {ch}
            </span>
          );
        const n = Number(ch);
        const k = digitIndex++;
        const loops = 2 + (k % 3);
        const steps = loops * 10 + n;
        return (
          <span key={i} aria-hidden className="relative inline-block overflow-hidden" style={{ height: "1em", lineHeight: 1 }}>
            <motion.span className="flex flex-col" initial={{ y: "0em" }} animate={{ y: `-${steps}em` }} transition={{ delay: delay + off + k * 0.06, duration: duration + k * 0.12, ease: [0.12, 0.8, 0.18, 1] }}>
              {Array.from({ length: steps + 1 }, (_, j) => (
                <span key={j} style={{ height: "1em", lineHeight: 1 }}>
                  {j % 10}
                </span>
              ))}
            </motion.span>
          </span>
        );
      })}
    </span>
  );
}

/** SVG path that draws itself. */
export function DrawPath({ d, stroke, width = 8, delay = 0, duration = 1.4, dash }: { d: string; stroke: string; width?: number; delay?: number; duration?: number; dash?: string }) {
  const st = useStatic();
  const off = useEnter();
  return (
    <motion.path
      d={d}
      fill="none"
      stroke={stroke}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={dash}
      initial={st ? false : { pathLength: 0 }}
      animate={{ pathLength: 1 }}
      transition={{ delay: delay + off, duration, ease: [0.45, 0, 0.2, 1] }}
    />
  );
}

/** Deterministic pseudo-random in [0,1) for composing scatter layouts. */
export const rnd = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
