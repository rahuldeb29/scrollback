/**
 * Scrollback graphic asset library — original vector artwork.
 * All shapes are generated from code (no external images), so they scale,
 * theme and export cleanly.
 */
import { useId, type CSSProperties, type SVGProps } from "react";

type Base = { className?: string; style?: CSSProperties };

export const C = {
  acid: "#E5FF32",
  violet: "#7800F5",
  pink: "#FF56C7",
  tang: "#FF793D",
  volt: "#343CFF",
  lav: "#C7A5FF",
  cream: "#FFF5DE",
  ink: "#141019",
  white: "#FFFFFF",
} as const;

const IRIDESCENT = [C.pink, C.violet, C.volt, "#3FE0FF", C.acid, C.tang, C.pink];

function useGid(prefix: string) {
  return `${prefix}${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
}

// ───────────────────────────── Starburst ─────────────────────────────

export function starPath(points: number, inner: number, cx = 50, cy = 50, r = 50): string {
  const pts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const rad = i % 2 === 0 ? r : r * inner;
    const a = (Math.PI * i) / points - Math.PI / 2;
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(2)},${(cy + rad * Math.sin(a)).toFixed(2)}`);
  }
  return `M${pts.join("L")}Z`;
}

export function Starburst({
  points = 16,
  inner = 0.72,
  fill = C.acid,
  stroke,
  strokeWidth = 2.5,
  spin = false,
  className,
  style,
  children,
}: Base & { points?: number; inner?: number; fill?: string; stroke?: string; strokeWidth?: number; spin?: boolean; children?: React.ReactNode }) {
  return (
    <div className={`${className && (className.includes("absolute") || className.includes("fixed")) ? "" : "relative"} ${className ?? ""}`} style={style}>
      <svg viewBox="-3 -3 106 106" className={`absolute inset-0 h-full w-full ${spin ? "animate-spin-slow" : ""}`} aria-hidden>
        <path d={starPath(points, inner)} fill={fill} stroke={stroke} strokeWidth={stroke ? strokeWidth : 0} strokeLinejoin="round" />
      </svg>
      {children && <div className="relative flex h-full w-full items-center justify-center">{children}</div>}
    </div>
  );
}

export function Sparkle({ fill = C.ink, className, style }: Base & { fill?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} style={style} aria-hidden>
      <path d="M20 0 C21.5 13 27 18.5 40 20 C27 21.5 21.5 27 20 40 C18.5 27 13 21.5 0 20 C13 18.5 18.5 13 20 0Z" fill={fill} />
    </svg>
  );
}

// ───────────────────────────── Ribbons & waves ─────────────────────────────

export function Ribbon({ className, style, variant = 0 }: Base & { variant?: 0 | 1 | 2 }) {
  const id = useGid("rb");
  const paths = [
    "M-20 260 C 80 120, 160 330, 260 190 S 420 40, 520 150",
    "M-20 80 C 120 200, 200 -20, 320 120 S 460 300, 540 200",
    "M40 -20 C 180 120, -40 220, 160 300 S 360 380, 300 540",
  ];
  const d = paths[variant];
  return (
    <svg viewBox="0 0 500 500" className={className} style={style} aria-hidden fill="none">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          {IRIDESCENT.map((c, i) => (
            <stop key={i} offset={i / (IRIDESCENT.length - 1)} stopColor={c} />
          ))}
        </linearGradient>
      </defs>
      <path d={d} stroke={C.ink} strokeWidth="86" strokeLinecap="round" opacity="0.35" transform="translate(10 12)" />
      <path d={d} stroke={`url(#${id})`} strokeWidth="80" strokeLinecap="round" />
      {[-26, -13, 0, 13, 26].map((o, i) => (
        <path key={i} d={d} stroke="white" strokeOpacity={0.18 + (i % 2) * 0.12} strokeWidth="2" transform={`translate(${o * 0.6} ${o})`} />
      ))}
    </svg>
  );
}

export function Waves({ className, style, lines = 14, colors = IRIDESCENT }: Base & { lines?: number; colors?: readonly string[] }) {
  const id = useGid("wv");
  return (
    <svg viewBox="0 0 400 200" className={className} style={style} aria-hidden fill="none" preserveAspectRatio="none">
      <defs>
        <linearGradient id={id} x1="0" x2="1">
          {colors.map((c, i) => (
            <stop key={i} offset={i / (colors.length - 1)} stopColor={c} />
          ))}
        </linearGradient>
      </defs>
      {Array.from({ length: lines }, (_, i) => (
        <path key={i} d={`M0 ${40 + i * 9} C 100 ${-20 + i * 12}, 220 ${180 - i * 4}, 400 ${60 + i * 8}`} stroke={`url(#${id})`} strokeWidth="3.5" />
      ))}
    </svg>
  );
}

// ───────────────────────────── Checkerboards & grids ─────────────────────────────

export function Checker({ className, style, cols = 8, rows = 8, a = C.ink, b = C.acid, warp = 0.18, seed = 1 }: Base & { cols?: number; rows?: number; a?: string; b?: string; warp?: number; seed?: number }) {
  const W = 400;
  const H = 400;
  const f = (x: number, y: number): [number, number] => {
    const nx = x / W;
    const ny = y / H;
    return [x + Math.sin(ny * Math.PI * 2 + seed) * W * warp * 0.35 * ny, y + Math.sin(nx * Math.PI * 1.6 + seed * 2) * H * warp * 0.3];
  };
  const cells: React.ReactNode[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x0 = (c / cols) * W, x1 = ((c + 1) / cols) * W, y0 = (r / rows) * H, y1 = ((r + 1) / rows) * H;
      const pts = [f(x0, y0), f(x1, y0), f(x1, y1), f(x0, y1)].map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ");
      cells.push(<polygon key={`${r}-${c}`} points={pts} fill={(r + c) % 2 ? a : b} />);
    }
  }
  return (
    <svg viewBox="-60 -60 520 520" className={className} style={style} aria-hidden preserveAspectRatio="xMidYMid slice">
      {cells}
    </svg>
  );
}

export function DistortedGrid({ className, style, stroke = C.ink, n = 10 }: Base & { stroke?: string; n?: number }) {
  const lines: string[] = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * 300;
    lines.push(`M0 ${t} Q 150 ${t + Math.sin(i) * 40} 300 ${t}`);
    lines.push(`M${t} 0 Q ${t + Math.cos(i) * 40} 150 ${t} 300`);
  }
  return (
    <svg viewBox="0 0 300 300" className={className} style={style} aria-hidden fill="none">
      {lines.map((d, i) => (
        <path key={i} d={d} stroke={stroke} strokeWidth="1.5" />
      ))}
    </svg>
  );
}

// ───────────────────────────── Flowers & chrome ─────────────────────────────

export function Flower({ className, style, petals = 9, colors = [C.acid, C.violet, C.pink] }: Base & { petals?: number; colors?: string[] }) {
  const id = useGid("fl");
  return (
    <svg viewBox="-110 -110 220 220" className={className} style={style} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={colors[0]} />
          <stop offset="0.55" stopColor={colors[1]} />
          <stop offset="1" stopColor={colors[2]} />
        </linearGradient>
      </defs>
      {Array.from({ length: petals }, (_, i) => (
        <g key={i} transform={`rotate(${(360 / petals) * i})`}>
          <path d="M0 0 C 30 -30, 28 -92, 0 -104 C -28 -92, -30 -30, 0 0Z" fill={`url(#${id})`} stroke={C.ink} strokeWidth="3" />
          <path d="M0 -14 C 10 -40, 8 -78, 0 -92" stroke={C.ink} strokeOpacity=".4" strokeWidth="2" fill="none" />
        </g>
      ))}
      <circle r="20" fill={C.ink} />
      <circle r="10" fill={colors[0]} />
    </svg>
  );
}

export function ChromeBlob({ className, style }: Base) {
  const id = useGid("cb");
  return (
    <svg viewBox="0 0 200 200" className={className} style={style} aria-hidden>
      <defs>
        <radialGradient id={id} cx="35%" cy="30%" r="80%">
          <stop offset="0" stopColor="#fff" />
          <stop offset=".25" stopColor={C.lav} />
          <stop offset=".5" stopColor={C.pink} />
          <stop offset=".75" stopColor={C.volt} />
          <stop offset="1" stopColor={C.ink} />
        </radialGradient>
      </defs>
      <path d="M100 12 C150 10 190 50 186 98 C182 148 146 190 98 188 C48 186 12 150 14 100 C16 56 52 14 100 12Z" fill={`url(#${id})`} />
      <ellipse cx="72" cy="58" rx="26" ry="12" fill="#fff" opacity=".7" transform="rotate(-25 72 58)" />
    </svg>
  );
}

// ───────────────────────────── Hand-drawn marks ─────────────────────────────

export function Scribble({ className, style, stroke = C.pink, width = 8 }: Base & { stroke?: string; width?: number }) {
  return (
    <svg viewBox="0 0 300 60" className={className} style={style} aria-hidden fill="none">
      <path d="M6 40 C 60 18, 120 52, 180 30 S 270 14, 294 26 M 40 50 C 110 34, 190 54, 260 40" stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function HandArrow({ className, style, stroke = C.pink, width = 6 }: Base & { stroke?: string; width?: number }) {
  return (
    <svg viewBox="0 0 160 120" className={className} style={style} aria-hidden fill="none">
      <path d="M10 100 C 30 40, 90 20, 140 30" stroke={stroke} strokeWidth={width} strokeLinecap="round" />
      <path d="M118 12 L 144 30 L 116 48" stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Squiggle({ className, style, stroke = C.ink }: Base & { stroke?: string }) {
  return (
    <svg viewBox="0 0 120 40" className={className} style={style} aria-hidden fill="none">
      <path d="M4 20 Q 14 4 24 20 T 44 20 T 64 20 T 84 20 T 104 20 T 116 20" stroke={stroke} strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

export function Burstlines({ className, style, stroke = C.pink }: Base & { stroke?: string }) {
  return (
    <svg viewBox="0 0 60 60" className={className} style={style} aria-hidden fill="none">
      <path d="M8 40 L22 30 M14 18 L28 22 M30 6 L34 20" stroke={stroke} strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

// ───────────────────────────── Illustrations ─────────────────────────────

export function PixelHeart({ className, style }: Base) {
  const map = [
    "..XXX...XXX..",
    ".XHHHX.XHHHX.",
    "XHWWHHXHHHHPX",
    "XHWHHHHHHHHPX",
    "XHHHHHHHHHPPX",
    ".XHHHHHHHPPX.",
    "..XHHHHHPPX..",
    "...XHHHPPX...",
    "....XHPPX....",
    ".....XPX.....",
    "......X......",
  ];
  const col: Record<string, string> = { X: C.ink, H: C.pink, W: "#FFC7EC", P: "#D9269F" };
  return (
    <svg viewBox="0 0 13 11" className={className} style={style} aria-hidden shapeRendering="crispEdges">
      {map.flatMap((row, y) => row.split("").map((ch, x) => (col[ch] ? <rect key={`${x}-${y}`} x={x} y={y} width="1.02" height="1.02" fill={col[ch]} /> : null)))}
    </svg>
  );
}

export function Hourglass({ className, style }: Base) {
  const id = useGid("hg");
  return (
    <svg viewBox="0 0 160 220" className={className} style={style} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" x2="1">
          <stop offset="0" stopColor={C.violet} />
          <stop offset="1" stopColor={C.pink} />
        </linearGradient>
      </defs>
      <rect x="10" y="6" width="140" height="22" rx="8" fill={C.ink} />
      <rect x="10" y="192" width="140" height="22" rx="8" fill={C.ink} />
      <path d="M28 28 C 28 80, 72 96, 72 110 C 72 124, 28 140, 28 192 L132 192 C 132 140, 88 124, 88 110 C 88 96, 132 80, 132 28Z" fill="#fff" fillOpacity=".55" stroke={C.ink} strokeWidth="6" />
      <path d="M44 60 C 56 84, 76 96, 80 104 C 84 96, 104 84, 116 60Z" fill={`url(#${id})`} />
      <path d="M80 110 L80 160" stroke={C.pink} strokeWidth="4" strokeDasharray="4 6" />
      <path d="M38 188 C 50 150, 110 150, 122 188Z" fill={`url(#${id})`} />
    </svg>
  );
}

export function Moon({ className, style }: Base) {
  const id = useGid("mn");
  return (
    <svg viewBox="0 0 120 120" className={className} style={style} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" />
          <stop offset="1" stopColor={C.lav} />
        </linearGradient>
      </defs>
      <path d="M78 8 A 54 54 0 1 0 112 84 A 44 44 0 1 1 78 8Z" fill={`url(#${id})`} />
    </svg>
  );
}

export function Bookmark({ className, style }: Base) {
  const id = useGid("bm");
  return (
    <svg viewBox="0 0 140 180" className={className} style={style} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={C.pink} />
          <stop offset="1" stopColor={C.violet} />
        </linearGradient>
      </defs>
      <path d="M22 14 H118 a8 8 0 0 1 8 8 V168 L70 128 L14 168 V22 a8 8 0 0 1 8 -8Z" fill={C.ink} transform="translate(6 6)" />
      <path d="M22 14 H118 a8 8 0 0 1 8 8 V168 L70 128 L14 168 V22 a8 8 0 0 1 8 -8Z" fill={`url(#${id})`} stroke={C.ink} strokeWidth="5" strokeLinejoin="round" />
      {[40, 56, 72, 88].map((y) => (
        <path key={y} d={`M30 ${y} Q 70 ${y - 10} 110 ${y}`} stroke="#fff" strokeOpacity=".35" strokeWidth="3" fill="none" />
      ))}
    </svg>
  );
}

export function ReelCards({ className, style }: Base) {
  const id = useGid("rc");
  return (
    <svg viewBox="0 0 220 200" className={className} style={style} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={C.pink} />
          <stop offset="1" stopColor={C.violet} />
        </linearGradient>
      </defs>
      <rect x="18" y="40" width="96" height="140" rx="14" fill={C.lav} stroke={C.ink} strokeWidth="5" transform="rotate(-14 66 110)" />
      <rect x="54" y="26" width="96" height="140" rx="14" fill={C.pink} stroke={C.ink} strokeWidth="5" transform="rotate(-4 102 96)" />
      <rect x="92" y="14" width="104" height="150" rx="14" fill={`url(#${id})`} stroke={C.ink} strokeWidth="5" transform="rotate(10 144 89)" />
      <path d="M130 70 L170 92 L130 114Z" fill="#fff" stroke={C.ink} strokeWidth="4" strokeLinejoin="round" transform="rotate(10 144 89)" />
    </svg>
  );
}

export function People({ className, style }: Base) {
  return (
    <svg viewBox="0 0 220 140" className={className} style={style} aria-hidden>
      <g stroke={C.ink} strokeWidth="5">
        <circle cx="48" cy="44" r="24" fill={C.pink} />
        <path d="M6 132 C 6 92, 90 92, 90 132Z" fill={C.pink} />
        <circle cx="172" cy="44" r="24" fill={C.lav} />
        <path d="M130 132 C 130 92, 214 92, 214 132Z" fill={C.lav} />
        <circle cx="110" cy="36" r="30" fill={C.ink} />
        <path d="M54 136 C 54 84, 166 84, 166 136Z" fill={C.ink} />
      </g>
    </svg>
  );
}

export function Lock({ className, style, fill = C.cream }: Base & { fill?: string }) {
  return (
    <svg viewBox="0 0 120 150" className={className} style={style} aria-hidden fill="none">
      <path d="M30 66 V44 a30 30 0 0 1 60 0 V66" stroke={fill} strokeWidth="12" strokeLinecap="round" />
      <rect x="12" y="62" width="96" height="80" rx="14" fill={fill} />
      <circle cx="60" cy="96" r="10" fill={C.ink} />
      <rect x="55" y="98" width="10" height="24" rx="4" fill={C.ink} />
    </svg>
  );
}

export function Clock({ className, style }: Base) {
  return (
    <svg viewBox="0 0 60 60" className={className} style={style} aria-hidden>
      <circle cx="30" cy="30" r="26" fill={C.acid} stroke={C.ink} strokeWidth="4" />
      <path d="M30 14 V30 L40 38" stroke={C.ink} strokeWidth="5" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function ZipIcon({ className, style }: Base) {
  return (
    <svg viewBox="0 0 80 96" className={className} style={style} aria-hidden>
      <path d="M8 4 H52 L72 24 V88 a4 4 0 0 1 -4 4 H8 a4 4 0 0 1 -4 -4 V8 a4 4 0 0 1 4 -4Z" fill="#fff" stroke={C.ink} strokeWidth="5" strokeLinejoin="round" />
      <path d="M52 4 V24 H72" fill="none" stroke={C.ink} strokeWidth="5" strokeLinejoin="round" />
      {[10, 18, 26, 34].map((y, i) => (
        <rect key={y} x={i % 2 ? 26 : 20} y={y} width="8" height="6" fill={C.ink} />
      ))}
      <rect x="8" y="52" width="60" height="28" rx="4" fill={C.ink} />
      <text x="38" y="73" textAnchor="middle" fontFamily="var(--font-grotesk)" fontWeight="800" fontSize="20" fill="#fff">ZIP</text>
    </svg>
  );
}

/** Generic cloud-drive triangle mark used next to the "Import from Google Drive" option. */
export function DriveIcon({ className, style }: Base) {
  return (
    <svg viewBox="0 0 87.3 78" className={className} style={style} aria-hidden>
      <path d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z" fill="#0066da" />
      <path d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0 -1.2 4.5h27.5z" fill="#00ac47" />
      <path d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z" fill="#ea4335" />
      <path d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z" fill="#00832d" />
      <path d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z" fill="#2684fc" />
      <path d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z" fill="#ffba00" />
    </svg>
  );
}

/** Original retro point-and-shoot camera sticker. */
export function CameraSticker({ className, style }: Base) {
  const id = useGid("cam");
  return (
    <svg viewBox="0 0 160 130" className={className} style={style} aria-hidden>
      <defs>
        <radialGradient id={id} cx="38%" cy="35%" r="70%">
          <stop offset="0" stopColor="#fff" />
          <stop offset=".35" stopColor={C.lav} />
          <stop offset=".7" stopColor={C.volt} />
          <stop offset="1" stopColor={C.ink} />
        </radialGradient>
      </defs>
      <g stroke={C.ink} strokeWidth="5" strokeLinejoin="round">
        <rect x="24" y="14" width="34" height="18" rx="4" fill={C.pink} />
        <rect x="104" y="18" width="30" height="14" rx="4" fill={C.acid} />
        <rect x="8" y="28" width="144" height="92" rx="16" fill={C.cream} />
        <path d="M8 52 H152" fill="none" />
        <rect x="8" y="88" width="144" height="32" rx="0" fill={C.tang} />
        <path d="M8 104 v4 a12 12 0 0 0 12 12 h120 a12 12 0 0 0 12 -12 v-4" fill="none" />
        <circle cx="80" cy="76" r="36" fill={C.ink} />
        <circle cx="80" cy="76" r="25" fill={`url(#${id})`} />
      </g>
      <circle cx="72" cy="68" r="6" fill="#fff" opacity=".85" />
      <rect x="120" y="38" width="20" height="10" rx="3" fill={C.violet} stroke={C.ink} strokeWidth="3" />
    </svg>
  );
}

export function Logo({ className, style }: Base) {
  return (
    // Scrollback's own mark: a rewind "play head" inside a burst. Deliberately not a
    // rounded square/camera, so it can't be mistaken for the Instagram glyph.
    <svg viewBox="0 0 40 40" className={className} style={style} aria-hidden>
      <path d={starPath(12, 0.8, 20, 20, 19)} fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      <path d="M20 13.5 L12 20 L20 26.5 Z M28.5 13.5 L20.5 20 L28.5 26.5 Z" fill="currentColor" />
    </svg>
  );
}

export function ArrowRight({ className, style, ...rest }: Base & SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" className={className} style={style} aria-hidden fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" {...rest}>
      <path d="M4 12h15M13 5l7 7-7 7" />
    </svg>
  );
}

export function Grain({ className, opacity = 0.16 }: { className?: string; opacity?: number }) {
  return <div aria-hidden className={`pointer-events-none absolute inset-0 mix-blend-overlay ${className ?? ""}`} style={{ backgroundImage: "var(--grain)", opacity }} />;
}
