"use client";
/**
 * Portraits: real profile photos (when legitimately available) or a designed,
 * deterministic generative avatar, framed in the Scrollback visual language.
 * Images are always same-origin data URLs, so exports are never tainted.
 */
import { motion } from "motion/react";
import { useId, type CSSProperties, type ReactNode } from "react";
import { useProfile, type AvatarRef } from "@/lib/avatars/service";
import { useStatic } from "../story/primitives";
import { C, starPath } from "./art";

const PAIRS: [string, string, string][] = [
  [C.pink, C.violet, C.acid],
  [C.acid, C.tang, C.ink],
  [C.lav, C.volt, C.acid],
  [C.tang, C.pink, C.cream],
  [C.volt, C.acid, C.pink],
  [C.violet, C.lav, C.acid],
  [C.cream, C.pink, C.violet],
  [C.acid, C.violet, C.pink],
];

function hash(s: string): number {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619) >>> 0;
  return h >>> 0;
}

export function initialsOf(name: string): string {
  const clean = name.replace(/\([^)]*\)/g, " ").replace(/^@/, "").trim();
  const parts = clean.split(/[\s._-]+/).map((w) => w.match(/[\p{L}\p{N}]/u)?.[0] ?? "").filter(Boolean);
  return ((parts[0] ?? "?") + (parts[1] ?? "")).toUpperCase();
}

/** Deterministic generative avatar: same seed → same artwork. Never a face. */
export function GenAvatar({ seed, label, className, style }: { seed: string; label: string; className?: string; style?: CSSProperties }) {
  const h = hash(seed || "?");
  const [bg, fg, accent] = PAIRS[h % PAIRS.length];
  const pattern = (h >>> 3) % 5;
  const rot = ((h >>> 7) % 8) * 15;
  const id = useId().replace(/:/g, "");
  const dark = bg === C.ink || bg === C.violet || bg === C.volt;
  return (
    <svg viewBox="0 0 100 100" className={className} style={style} aria-hidden>
      <defs>
        <clipPath id={`ga${id}`}>
          <rect width="100" height="100" />
        </clipPath>
      </defs>
      <g clipPath={`url(#ga${id})`}>
        <rect width="100" height="100" fill={bg} />
        <g transform={`rotate(${rot} 50 50)`}>
          {pattern === 0 && [46, 36, 26, 16].map((r, i) => <circle key={r} cx="50" cy="50" r={r} fill={i % 2 ? bg : fg} />)}
          {pattern === 1 &&
            Array.from({ length: 36 }, (_, i) => (i + Math.floor(i / 6)) % 2 === 0 && <rect key={i} x={-10 + (i % 6) * 20} y={-10 + Math.floor(i / 6) * 20} width="20" height="20" fill={fg} />)}
          {pattern === 2 && Array.from({ length: 8 }, (_, i) => <rect key={i} x={-20} y={-20 + i * 18} width="140" height="9" fill={fg} />)}
          {pattern === 3 &&
            Array.from({ length: 8 }, (_, i) => <ellipse key={i} cx="50" cy="24" rx="11" ry="24" fill={i % 2 ? fg : accent} transform={`rotate(${i * 45} 50 50)`} />)}
          {pattern === 4 && Array.from({ length: 25 }, (_, i) => <circle key={i} cx={10 + (i % 5) * 20} cy={10 + Math.floor(i / 5) * 20} r={i % 3 ? 5 : 8} fill={i % 2 ? fg : accent} />)}
        </g>
        <circle cx="50" cy="50" r="27" fill={dark ? C.cream : C.ink} />
        <text
          x="50"
          y="50"
          textAnchor="middle"
          dominantBaseline="central"
          fontFamily="var(--font-bricolage), 'Arial Black', sans-serif"
          fontWeight="800"
          fontSize={label.length > 2 ? 18 : 26}
          fill={dark ? C.ink : accent === C.ink ? C.acid : accent}
          letterSpacing="-1"
        >
          {label}
        </text>
      </g>
    </svg>
  );
}

export type Frame = "starburst" | "iridescent" | "polaroid" | "blob" | "sticker" | "plain";

const BLOB = "M0.5,0.02 C0.74,0.01 0.95,0.18 0.98,0.45 C1.01,0.72 0.83,0.97 0.53,0.99 C0.24,1.01 0.02,0.82 0.01,0.54 C0,0.26 0.22,0.03 0.5,0.02 Z";

/** The image (or generative fallback) clipped to a shape. */
function Face({ who, hidden, rank, shape, reveal, delay }: { who: AvatarRef; hidden?: boolean; rank?: number; shape: "circle" | "square" | "blob"; reveal?: boolean; delay: number }) {
  const p = useProfile(who);
  const st = useStatic();
  const id = useId().replace(/:/g, "");
  const seed = p.username ?? who.name ?? who.key;
  // People are labelled by the name the story shows for them; accounts by their handle.
  const label = hidden ? (rank ? `#${rank}` : "?") : initialsOf(who.name ?? p.username ?? "?");
  const showPhoto = !!p.pictureUrl && !hidden;
  const clip = shape === "circle" ? "circle(50% at 50% 50%)" : shape === "blob" ? `url(#blob${id})` : undefined;
  const inner = showPhoto ? (
    // eslint-disable-next-line @next/next/no-img-element -- same-origin data URL; next/image adds nothing here
    <img src={p.pictureUrl!} alt="" draggable={false} className="h-full w-full object-cover" />
  ) : (
    <GenAvatar seed={hidden ? `rank-${rank ?? 0}` : seed} label={label} className="h-full w-full" />
  );
  return (
    <div className="absolute inset-0" style={{ clipPath: clip }}>
      {shape === "blob" && (
        <svg width="0" height="0" className="absolute" aria-hidden>
          <clipPath id={`blob${id}`} clipPathUnits="objectBoundingBox">
            <path d={BLOB} />
          </clipPath>
        </svg>
      )}
      {reveal && !st ? (
        <motion.div className="h-full w-full" initial={{ filter: "blur(28px) saturate(0)", scale: 1.25 }} animate={{ filter: "blur(0px) saturate(1)", scale: 1 }} transition={{ delay, duration: 1.1, ease: [0.16, 1, 0.3, 1] }}>
          {inner}
        </motion.div>
      ) : (
        inner
      )}
    </div>
  );
}

export interface PortraitProps {
  who: AvatarRef;
  /** Size in px (in the coordinate space it is rendered in). */
  size: number;
  frame?: Frame;
  hidden?: boolean;
  rank?: number;
  /** Blur-to-sharp reveal (story only). */
  reveal?: boolean;
  delay?: number;
  accent?: string;
  rotate?: number;
  caption?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

export function Portrait({ who, size, frame = "sticker", hidden, rank, reveal, delay = 0, accent = C.acid, rotate = 0, caption, className, style }: PortraitProps) {
  const st = useStatic();
  const b = Math.max(3, size / 40); // ink line weight
  const box: CSSProperties = { width: size, height: size, transform: rotate ? `rotate(${rotate}deg)` : undefined, ...style };

  if (frame === "polaroid") {
    const pad = size * 0.06;
    return (
      <div className={`relative bg-white ${className ?? ""}`} style={{ ...box, height: size * 1.18, padding: pad, paddingBottom: size * 0.2, border: `${b}px solid ${C.ink}`, boxShadow: `${b * 3}px ${b * 3}px 0 ${C.ink}` }}>
        <div className="relative h-full w-full overflow-hidden" style={{ border: `${b * 0.6}px solid ${C.ink}` }}>
          <Face who={who} hidden={hidden} rank={rank} shape="square" reveal={reveal} delay={delay} />
        </div>
        {caption && (
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-center truncate px-[6%] font-grotesk font-extrabold text-ink" style={{ height: size * 0.2, fontSize: size * 0.08 }}>
            {caption}
          </div>
        )}
      </div>
    );
  }

  if (frame === "starburst") {
    return (
      <div className={`relative ${className ?? ""}`} style={box}>
        <motion.svg viewBox="-3 -3 106 106" className="absolute -inset-[16%] h-[132%] w-[132%]" animate={st ? undefined : { rotate: 360 }} transition={{ duration: 30, repeat: Infinity, ease: "linear" }} aria-hidden>
          <path d={starPath(22, 0.82)} fill={accent} stroke={C.ink} strokeWidth={1.4} strokeLinejoin="round" />
        </motion.svg>
        <div className="absolute inset-0 rounded-full" style={{ border: `${b}px solid ${C.ink}`, boxShadow: `${b * 2}px ${b * 2}px 0 ${C.ink}` }} />
        <div className="absolute" style={{ inset: b }}>
          <Face who={who} hidden={hidden} rank={rank} shape="circle" reveal={reveal} delay={delay} />
        </div>
      </div>
    );
  }

  if (frame === "iridescent") {
    return (
      <div className={`relative ${className ?? ""}`} style={box}>
        <motion.div
          className="absolute -inset-[9%] rounded-full"
          style={{ background: `conic-gradient(${C.pink}, ${C.violet}, ${C.volt}, #3FE0FF, ${C.acid}, ${C.tang}, ${C.pink})` }}
          animate={st ? undefined : { rotate: 360 }}
          transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
        />
        <div className="absolute -inset-[2%] rounded-full" style={{ background: C.ink }} />
        <div className="absolute inset-[2%]">
          <Face who={who} hidden={hidden} rank={rank} shape="circle" reveal={reveal} delay={delay} />
        </div>
      </div>
    );
  }

  if (frame === "blob") {
    return (
      <div className={`relative ${className ?? ""}`} style={box}>
        <svg viewBox="0 0 1 1" className="absolute h-full w-full" style={{ transform: `translate(${b * 3}px, ${b * 3}px)` }} aria-hidden>
          <path d={BLOB} fill={C.ink} />
        </svg>
        <svg viewBox="0 0 1 1" className="absolute -inset-[4%] h-[108%] w-[108%]" aria-hidden>
          <path d={BLOB} fill={accent} />
        </svg>
        <Face who={who} hidden={hidden} rank={rank} shape="blob" reveal={reveal} delay={delay} />
      </div>
    );
  }

  // sticker / plain
  return (
    <div className={`relative rounded-full ${className ?? ""}`} style={{ ...box, ...(frame === "sticker" ? { boxShadow: `0 0 0 ${b * 1.6}px #fff, 0 0 0 ${b * 2.6}px ${C.ink}, ${b * 3}px ${b * 3}px 0 ${b * 2.6}px ${C.ink}` } : {}) }}>
      <Face who={who} hidden={hidden} rank={rank} shape="circle" reveal={reveal} delay={delay} />
    </div>
  );
}
