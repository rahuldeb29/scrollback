/**
 * Original mascot characters for Meme Personality and Instagram Personality.
 * Built from simple vector parts (head shape + eyes + mouth + accessory) so
 * every personality gets its own distinct, ownable character.
 */
import { useId } from "react";
import type { MemeId, ArchetypeId } from "@/lib/personality";
import { C, starPath } from "./art";

type Head = "cat" | "blob" | "bean" | "owl" | "star" | "keyboard" | "butterfly" | "duo";
type Eyes = "shades" | "side" | "sleepy" | "wide" | "tears" | "angry" | "hearts" | "glow" | "closed";
type Mouth = "smirk" | "open" | "wail" | "flat" | "grin" | "o" | "smile";
type Extra = "beanie" | "bubbles" | "crown" | "moon" | "bookmarks" | "emojis" | "sparkles" | "spotlight" | "phone" | "none";

interface Spec {
  head: Head;
  body: string;
  eyes: Eyes;
  mouth: Mouth;
  extra: Extra;
}

const MEME_SPECS: Record<MemeId, Spec> = {
  "chill-guy": { head: "bean", body: "#B8E3A1", eyes: "sleepy", mouth: "smirk", extra: "beanie" },
  "meme-dealer": { head: "cat", body: "#FFFFFF", eyes: "shades", mouth: "flat", extra: "sparkles" },
  "yapping-cat": { head: "cat", body: "#FFB36B", eyes: "wide", mouth: "open", extra: "bubbles" },
  "side-eye-cat": { head: "cat", body: "#F4E9D8", eyes: "side", mouth: "flat", extra: "none" },
  "midnight-scroller": { head: "owl", body: "#7800F5", eyes: "glow", mouth: "o", extra: "moon" },
  "the-collector": { head: "blob", body: "#C7A5FF", eyes: "hearts", mouth: "grin", extra: "bookmarks" },
  "dramatic-cat": { head: "cat", body: "#E8E8F0", eyes: "tears", mouth: "wail", extra: "none" },
  "main-character": { head: "star", body: "#E5FF32", eyes: "shades", mouth: "grin", extra: "spotlight" },
  "keyboard-warrior": { head: "keyboard", body: "#FFF5DE", eyes: "angry", mouth: "open", extra: "sparkles" },
  "loyal-bestie": { head: "duo", body: "#FF56C7", eyes: "closed", mouth: "smile", extra: "none" },
  "reaction-machine": { head: "blob", body: "#FFD23F", eyes: "wide", mouth: "grin", extra: "emojis" },
  "social-butterfly": { head: "butterfly", body: "#FF793D", eyes: "wide", mouth: "smile", extra: "phone" },
};

const ARCH_SPECS: Record<ArchetypeId, Spec> = {
  "certified-yapper": { head: "blob", body: "#C7A5FF", eyes: "shades", mouth: "smile", extra: "bubbles" },
  "midnight-scroller": { head: "blob", body: "#343CFF", eyes: "glow", mouth: "o", extra: "moon" },
  "silent-observer": { head: "blob", body: "#FFF5DE", eyes: "side", mouth: "flat", extra: "none" },
  "reel-dealer": { head: "blob", body: "#FF56C7", eyes: "shades", mouth: "grin", extra: "phone" },
  collector: { head: "blob", body: "#E5FF32", eyes: "hearts", mouth: "smile", extra: "bookmarks" },
  "serial-liker": { head: "blob", body: "#E5FF32", eyes: "hearts", mouth: "grin", extra: "sparkles" },
  "social-butterfly": { head: "butterfly", body: "#FF56C7", eyes: "wide", mouth: "smile", extra: "none" },
  "main-character": { head: "star", body: "#E5FF32", eyes: "shades", mouth: "grin", extra: "crown" },
  "loyal-bestie": { head: "duo", body: "#FFF5DE", eyes: "closed", mouth: "smile", extra: "none" },
  commentator: { head: "keyboard", body: "#FF793D", eyes: "wide", mouth: "open", extra: "bubbles" },
  "emoji-addict": { head: "blob", body: "#E5FF32", eyes: "tears", mouth: "grin", extra: "emojis" },
  "occasional-visitor": { head: "bean", body: "#FF793D", eyes: "sleepy", mouth: "smile", extra: "none" },
};

export function MemeCritter({ id, className }: { id: MemeId; className?: string }) {
  return <Critter spec={MEME_SPECS[id]} className={className} label={id} />;
}
export function ArchetypeCritter({ id, body, className }: { id: ArchetypeId; body?: string; className?: string }) {
  const spec = ARCH_SPECS[id];
  return <Critter spec={body ? { ...spec, body } : spec} className={className} label={id} />;
}

/** Cloud-shaped blob path (the "colourful character" silhouette). */
const BLOB = "M60 70 C 40 70 30 52 44 40 C 40 18 70 10 82 26 C 92 8 126 10 130 32 C 152 26 172 44 160 64 C 182 74 178 106 156 110 C 162 134 136 150 116 138 C 104 160 70 158 64 136 C 40 144 22 122 34 104 C 14 96 22 70 46 74Z";

function Critter({ spec, className, label }: { spec: Spec; className?: string; label: string }) {
  const gid = `g${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const { head, body, eyes, mouth, extra } = spec;
  const ink = C.ink;
  const sw = 5;
  // Face anchor (eyes/mouth) differs per head
  const face = head === "keyboard" ? { x: 100, y: 96 } : head === "owl" ? { x: 100, y: 92 } : head === "star" ? { x: 100, y: 108 } : head === "duo" ? { x: 74, y: 104 } : { x: 100, y: 100 };

  return (
    <svg viewBox="0 0 200 200" className={className} role="img" aria-label={`Illustration: ${label.replace(/-/g, " ")}`}>
      <defs>
        <radialGradient id={gid} cx="35%" cy="30%" r="80%">
          <stop offset="0" stopColor="#fff" stopOpacity=".55" />
          <stop offset=".6" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>

      {extra === "spotlight" && <path d="M100 -10 L30 200 L170 200Z" fill="#fff" opacity=".25" />}
      {extra === "moon" && (
        <g transform="translate(140 18)">
          <path d="M28 0 A 26 26 0 1 0 50 38 A 20 20 0 1 1 28 0Z" fill={C.acid} stroke={ink} strokeWidth="3" />
        </g>
      )}

      {/* Head / body */}
      <g stroke={ink} strokeWidth={sw} strokeLinejoin="round">
        {head === "cat" && (
          <>
            <path d="M38 78 L46 22 L84 52 Q100 48 116 52 L154 22 L162 78 Q176 100 170 130 Q160 176 100 178 Q40 176 30 130 Q24 100 38 78Z" fill={body} />
            <path d="M52 40 L58 62 L72 52Z M148 40 L142 62 L128 52Z" fill={C.pink} strokeWidth="3" />
          </>
        )}
        {head === "blob" && <path d={BLOB} transform="translate(-4 14) scale(1.04)" fill={body} />}
        {head === "bean" && <path d="M100 26 C 150 26 170 70 166 118 C 162 162 136 182 100 182 C 62 182 36 160 34 118 C 32 70 50 26 100 26Z" fill={body} />}
        {head === "owl" && (
          <>
            <path d="M40 60 L52 26 L78 46 Q100 40 122 46 L148 26 L160 60 Q178 120 150 160 Q100 196 50 160 Q22 120 40 60Z" fill={body} />
            <path d="M70 150 Q100 170 130 150 Q100 130 70 150Z" fill={C.lav} strokeWidth="3" />
          </>
        )}
        {head === "star" && <path d={starPath(5, 0.55, 100, 108, 92)} fill={body} />}
        {head === "keyboard" && (
          <>
            <rect x="20" y="64" width="160" height="96" rx="16" fill={body} />
            {Array.from({ length: 7 }, (_, c) => (
              <rect key={c} x={30 + c * 21} y={118} width="15" height="12" rx="3" fill="#fff" strokeWidth="2.5" />
            ))}
            <rect x="30" y="136" width="140" height="14" rx="4" fill="#fff" strokeWidth="2.5" />
          </>
        )}
        {head === "butterfly" && (
          <>
            <path d="M100 100 C 60 20, 0 40, 20 96 C 0 150, 70 170, 100 120Z" fill={C.pink} />
            <path d="M100 100 C 140 20, 200 40, 180 96 C 200 150, 130 170, 100 120Z" fill={C.lav} />
            <ellipse cx="100" cy="106" rx="24" ry="52" fill={body} />
          </>
        )}
        {head === "duo" && (
          <>
            <circle cx="130" cy="98" r="54" fill={C.acid} />
            <circle cx="74" cy="104" r="58" fill={body} />
          </>
        )}
      </g>
      {head !== "keyboard" && head !== "butterfly" && <ellipse cx="80" cy="70" rx="40" ry="26" fill={`url(#${gid})`} />}

      {/* Second face for duo */}
      {head === "duo" && (
        <g stroke={ink} strokeWidth="4" fill="none" strokeLinecap="round">
          <path d="M118 88 q6 -6 12 0 M140 88 q6 -6 12 0" />
          <path d="M124 110 q12 12 24 0" />
        </g>
      )}

      <Eyes kind={eyes} x={face.x} y={face.y - 14} />
      <Mouth kind={mouth} x={face.x} y={face.y + 22} />

      {head === "cat" && (
        <g stroke={ink} strokeWidth="3" strokeLinecap="round">
          <path d="M30 112 L4 106 M30 124 L6 130 M170 112 L196 106 M170 124 L194 130" />
        </g>
      )}

      {extra === "beanie" && (
        <g stroke={ink} strokeWidth={sw}>
          <path d="M44 66 C 44 14, 156 14, 156 66Z" fill={C.tang} />
          <rect x="38" y="56" width="124" height="22" rx="10" fill={C.acid} />
          <circle cx="100" cy="14" r="12" fill={C.pink} />
        </g>
      )}
      {extra === "crown" && <path d="M58 26 L72 0 L88 20 L100 -6 L112 20 L128 0 L142 26Z" transform="translate(0 14)" fill={C.acid} stroke={ink} strokeWidth="4" strokeLinejoin="round" />}
      {extra === "bubbles" && (
        <g stroke={ink} strokeWidth="4">
          <path d="M150 10 h40 a8 8 0 0 1 8 8 v18 a8 8 0 0 1 -8 8 h-26 l-10 10 v-10 h-4 a8 8 0 0 1 -8 -8 v-18 a8 8 0 0 1 8 -8Z" fill="#fff" />
          <path d="M2 20 h34 a8 8 0 0 1 8 8 v14 a8 8 0 0 1 -8 8 h-4 v10 l-10 -10 h-20 a8 8 0 0 1 -8 -8 v-14 a8 8 0 0 1 8 -8Z" fill={C.acid} transform="translate(0 6)" />
          <g fill={ink} stroke="none">
            <circle cx="162" cy="27" r="3" />
            <circle cx="172" cy="27" r="3" />
            <circle cx="182" cy="27" r="3" />
          </g>
        </g>
      )}
      {extra === "bookmarks" && (
        <g stroke={ink} strokeWidth="4" strokeLinejoin="round">
          <path d="M150 112 h30 v52 l-15 -12 l-15 12Z" fill={C.pink} />
          <path d="M14 120 h26 v44 l-13 -10 l-13 10Z" fill={C.acid} />
        </g>
      )}
      {extra === "emojis" && (
        <g fontSize="30">
          <text x="150" y="40">😂</text>
          <text x="6" y="56">🔥</text>
          <text x="160" y="186">😭</text>
        </g>
      )}
      {extra === "sparkles" && (
        <g fill={ink}>
          <path d="M170 20 C171 30 176 35 186 36 C176 37 171 42 170 52 C169 42 164 37 154 36 C164 35 169 30 170 20Z" />
          <path d="M24 140 C25 148 29 152 37 153 C29 154 25 158 24 166 C23 158 19 154 11 153 C19 152 23 148 24 140Z" />
        </g>
      )}
      {extra === "phone" && (
        <g transform="translate(140 120) rotate(14)">
          <rect width="38" height="64" rx="8" fill={ink} />
          <rect x="4" y="6" width="30" height="50" rx="4" fill={C.acid} />
          <path d="M14 22 L26 31 L14 40Z" fill={ink} />
        </g>
      )}
    </svg>
  );
}

function Eyes({ kind, x, y }: { kind: Eyes; x: number; y: number }) {
  const ink = C.ink;
  const L = x - 26;
  const R = x + 26;
  switch (kind) {
    case "shades":
      // Pixel-art sunglasses drawn on a grid.
      return (
        <g transform={`translate(${x - 58} ${y - 14})`} shapeRendering="crispEdges">
          <rect x="0" y="0" width="116" height="7" fill={ink} />
          <rect x="6" y="7" width="44" height="20" fill={ink} />
          <rect x="66" y="7" width="44" height="20" fill={ink} />
          <rect x="50" y="7" width="16" height="7" fill={ink} />
          <rect x="12" y="10" width="7" height="7" fill="#fff" />
          <rect x="19" y="17" width="7" height="5" fill="#fff" />
          <rect x="72" y="10" width="7" height="7" fill="#fff" />
          <rect x="79" y="17" width="7" height="5" fill="#fff" />
        </g>
      );
    case "side":
      return (
        <g stroke={ink} strokeWidth="4">
          <ellipse cx={L} cy={y} rx="16" ry="11" fill="#fff" />
          <ellipse cx={R} cy={y} rx="16" ry="11" fill="#fff" />
          <circle cx={L + 9} cy={y + 1} r="6" fill={ink} />
          <circle cx={R + 9} cy={y + 1} r="6" fill={ink} />
          <path d={`M${L - 18} ${y - 6} L${L + 16} ${y - 12} M${R - 16} ${y - 12} L${R + 18} ${y - 6}`} strokeLinecap="round" />
        </g>
      );
    case "sleepy":
      return (
        <g stroke={ink} strokeWidth="5" strokeLinecap="round" fill="none">
          <path d={`M${L - 12} ${y} q12 8 24 0`} />
          <path d={`M${R - 12} ${y} q12 8 24 0`} />
          <path d={`M${L - 14} ${y - 6} h28 M${R - 14} ${y - 6} h28`} strokeWidth="4" />
        </g>
      );
    case "wide":
      return (
        <g stroke={ink} strokeWidth="4">
          <circle cx={L} cy={y} r="14" fill="#fff" />
          <circle cx={R} cy={y} r="14" fill="#fff" />
          <circle cx={L + 2} cy={y + 2} r="7" fill={ink} />
          <circle cx={R + 2} cy={y + 2} r="7" fill={ink} />
        </g>
      );
    case "tears":
      return (
        <g stroke={ink} strokeWidth="4">
          <path d={`M${L - 14} ${y} q14 -12 28 0`} fill="none" strokeLinecap="round" />
          <path d={`M${R - 14} ${y} q14 -12 28 0`} fill="none" strokeLinecap="round" />
          <path d={`M${L - 4} ${y + 4} q-8 30 0 60 q10 -30 6 -60Z`} fill="#5BC8FF" strokeWidth="3" />
          <path d={`M${R + 4} ${y + 4} q8 30 0 60 q-10 -30 -6 -60Z`} fill="#5BC8FF" strokeWidth="3" />
        </g>
      );
    case "angry":
      return (
        <g stroke={ink} strokeWidth="5" strokeLinecap="round">
          <path d={`M${L - 16} ${y - 14} L${L + 12} ${y - 4} M${R + 16} ${y - 14} L${R - 12} ${y - 4}`} />
          <circle cx={L} cy={y + 6} r="6" fill={ink} />
          <circle cx={R} cy={y + 6} r="6" fill={ink} />
        </g>
      );
    case "hearts":
      return (
        <g fill={C.pink} stroke={ink} strokeWidth="3">
          {[L, R].map((cx) => (
            <path key={cx} d={`M${cx} ${y + 12} C ${cx - 24} ${y - 2} ${cx - 10} ${y - 20} ${cx} ${y - 6} C ${cx + 10} ${y - 20} ${cx + 24} ${y - 2} ${cx} ${y + 12}Z`} />
          ))}
        </g>
      );
    case "glow":
      return (
        <g stroke={ink} strokeWidth="4">
          <circle cx={L} cy={y} r="20" fill={C.acid} />
          <circle cx={R} cy={y} r="20" fill={C.acid} />
          <circle cx={L} cy={y} r="8" fill={ink} />
          <circle cx={R} cy={y} r="8" fill={ink} />
          <path d={`M${x - 8} ${y + 14} L${x} ${y + 26} L${x + 8} ${y + 14}Z`} fill={C.tang} strokeWidth="3" />
        </g>
      );
    case "closed":
      return (
        <g stroke={ink} strokeWidth="5" strokeLinecap="round" fill="none">
          <path d={`M${L - 12} ${y + 2} q12 -12 24 0`} />
          <path d={`M${R - 12} ${y + 2} q12 -12 24 0`} />
        </g>
      );
  }
}

function Mouth({ kind, x, y }: { kind: Mouth; x: number; y: number }) {
  const ink = C.ink;
  switch (kind) {
    case "smirk":
      return <path d={`M${x - 16} ${y} q20 10 32 -6`} stroke={ink} strokeWidth="5" fill="none" strokeLinecap="round" />;
    case "open":
      return <path d={`M${x - 22} ${y - 6} q22 40 44 0Z`} fill={C.pink} stroke={ink} strokeWidth="4" strokeLinejoin="round" />;
    case "wail":
      return <ellipse cx={x} cy={y + 6} rx="16" ry="20" fill={ink} />;
    case "flat":
      return <path d={`M${x - 14} ${y} h28`} stroke={ink} strokeWidth="5" strokeLinecap="round" />;
    case "grin":
      return (
        <g stroke={ink} strokeWidth="4" strokeLinejoin="round">
          <path d={`M${x - 26} ${y - 6} q26 34 52 0Z`} fill="#fff" />
          <path d={`M${x - 20} ${y + 1} h40`} strokeWidth="2.5" />
        </g>
      );
    case "o":
      return <circle cx={x} cy={y + 2} r="8" fill={ink} />;
    case "smile":
      return <path d={`M${x - 18} ${y - 2} q18 18 36 0`} stroke={ink} strokeWidth="5" fill="none" strokeLinecap="round" />;
  }
}
