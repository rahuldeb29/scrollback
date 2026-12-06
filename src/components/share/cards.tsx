"use client";
/**
 * Shareable cards, rendered at their exact export size (e.g. 1080×1350).
 * The same element is used for the on-screen preview (scaled down) and the
 * PNG export, so the preview is accurate.
 */
import type { CSSProperties, ReactNode } from "react";
import type { StoryData, SlideId } from "@/lib/story";
import type { Roast } from "@/lib/roast";
import type { FriendshipStats } from "@/lib/friendship";
import { C, Flower, Logo, Ribbon, Sparkle, Starburst, Waves, Grain } from "../graphics/art";
import { ArchetypeCritter, MemeCritter } from "../graphics/critters";
import { Slide, SLIDE_BG, recapRows } from "../story/slides";
import { Portrait } from "../graphics/portrait";
import { creatorRef, personRef, selfRef } from "@/lib/avatars/service";
import { friendRecapRows, type FriendNames } from "../friendship/slides";

export interface Theme {
  id: string;
  name: string;
  bg: string;
  fg: string;
  accent: string;
  alt: string;
}

export const THEMES: Theme[] = [
  { id: "acid", name: "Acid", bg: C.acid, fg: C.ink, accent: C.pink, alt: C.violet },
  { id: "violet", name: "Violet", bg: C.violet, fg: "#FFFFFF", accent: C.acid, alt: C.pink },
  { id: "pink", name: "Pink", bg: C.pink, fg: C.ink, accent: C.acid, alt: C.violet },
  { id: "night", name: "Night", bg: C.ink, fg: "#FFFFFF", accent: C.acid, alt: C.pink },
  { id: "cream", name: "Cream", bg: C.cream, fg: C.ink, accent: C.tang, alt: C.violet },
  { id: "orange", name: "Orange", bg: C.tang, fg: C.ink, accent: C.volt, alt: C.cream },
];

const EMOJI_FONT = "'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif";

type Size = { w: number; h: number };
const unit = ({ w, h }: Size) => Math.min(w, h) / 1080;
const isWide = ({ w, h }: Size) => w >= h;

/** Shared frame: background, decoration, footer with wordmark + demo badge. */
function Frame({ size, theme, d, children, deco = true }: { size: Size; theme: Theme; d: StoryData; children: ReactNode; deco?: boolean }) {
  const u = unit(size);
  const px = (n: number) => n * u;
  return (
    <div className="relative overflow-hidden" style={{ width: size.w, height: size.h, background: theme.bg, color: theme.fg }}>
      {deco && (
        <>
          <Starburst className="absolute" style={{ right: px(-170), top: px(-170), width: px(460), height: px(460) }} points={16} inner={0.62} fill={theme.accent} />
          <Sparkle className="absolute" style={{ right: px(300), top: px(40), width: px(70) }} fill={theme.fg === "#FFFFFF" ? theme.accent : C.ink} />
        </>
      )}
      {children}
      <div className="absolute flex items-center justify-between" style={{ left: px(56), right: px(56), bottom: px(40), gap: px(20) }}>
        <div className="flex items-center font-grotesk font-extrabold" style={{ gap: px(12), fontSize: px(30) }}>
          <Logo style={{ width: px(42), height: px(42) }} />
          Scrollback {d.year}
        </div>
        {d.demo && (
          <div className="rounded-full border-current font-grotesk font-extrabold uppercase" style={{ borderWidth: px(3), padding: `${px(4)}px ${px(18)}px`, fontSize: px(24) }}>
            ★ Demo data
          </div>
        )}
      </div>
      <Grain opacity={0.12} />
    </div>
  );
}

// ───────────────────────────── Slide card ─────────────────────────────

export function SlideCard({ id, d, size, theme }: { id: SlideId; d: StoryData; size: Size; theme: Theme }) {
  if (size.w === 1080 && size.h === 1920) {
    return (
      <div className="relative" style={{ width: 1080, height: 1920, background: SLIDE_BG[id] }}>
        <Slide id={id} d={d} />
      </div>
    );
  }
  const u = unit(size);
  const px = (n: number) => n * u;
  const wide = isWide(size);
  const pad = px(70);
  const headerH = wide ? 0 : px(230);
  const slideH = size.h - pad * 2 - headerH - px(40);
  const scale = slideH / 1920;
  const slideW = 1080 * scale;
  const title = d.name ? `${d.name}'s ${d.year}` : `My ${d.year}`;
  return (
    <Frame size={size} theme={theme} d={d}>
      {wide ? (
        <div className="absolute flex flex-col justify-center" style={{ left: pad + slideW + px(80), right: pad, top: pad, bottom: px(120) }}>
          <div className="font-grotesk font-extrabold uppercase" style={{ fontSize: px(34) }}>
            Instagram Wrapped
          </div>
          <div className="poster" style={{ fontSize: px(size.w > 1500 ? 150 : 110), lineHeight: 0.88, marginTop: px(10) }}>
            {title}
          </div>
          <div className="mt-4 rounded-full font-grotesk font-extrabold uppercase" style={{ background: theme.accent, color: C.ink, padding: `${px(10)}px ${px(26)}px`, fontSize: px(30), width: "fit-content", marginTop: px(26), border: `${px(4)}px solid ${C.ink}` }}>
            Made with Scrollback
          </div>
        </div>
      ) : (
        <div className="absolute text-center" style={{ left: pad, right: pad, top: px(60) }}>
          <div className="font-grotesk font-extrabold uppercase" style={{ fontSize: px(30) }}>
            Instagram Wrapped
          </div>
          <div className="poster" style={{ fontSize: px(120), lineHeight: 0.9 }}>
            {title}
          </div>
        </div>
      )}
      <div
        className="absolute overflow-hidden"
        style={{
          left: wide ? pad + px(10) : (size.w - slideW) / 2,
          top: wide ? (size.h - slideH) / 2 - px(20) : pad + headerH,
          width: slideW,
          height: slideH,
          borderRadius: px(36),
          border: `${px(6)}px solid ${C.ink}`,
          boxShadow: `${px(16)}px ${px(16)}px 0 ${C.ink}`,
          transform: "rotate(-2deg)",
          background: SLIDE_BG[id],
        }}
      >
        <div className="absolute left-0 top-0" style={{ width: 1080, height: 1920, transform: `scale(${scale})`, transformOrigin: "top left" }}>
          <Slide id={id} d={d} />
        </div>
      </div>
    </Frame>
  );
}

// ───────────────────────────── Recap card ─────────────────────────────

export function RecapCard({ d, size, theme, include }: { d: StoryData; size: Size; theme: Theme; include?: string[] }) {
  const u = unit(size);
  const px = (n: number) => n * u;
  const all = recapRows(d);
  const rows = include ? all.filter((r) => include.includes(r.label)) : all;
  const wide = isWide(size);
  const cols = size.w > 1500 ? 3 : wide ? 2 : rows.length > 6 && size.h < 1600 ? 2 : 1;
  const title = d.name ? `${d.name}'s Instagram year` : "My Instagram year";
  return (
    <Frame size={size} theme={theme} d={d}>
      <div className="absolute" style={{ left: px(70), right: px(70), top: px(70) }}>
        <div className="font-grotesk font-extrabold uppercase" style={{ fontSize: px(32), opacity: 0.85 }}>
          Scrollback · {d.year}
        </div>
        <div className="grotesk" style={{ fontSize: px(Math.min(wide ? 96 : 104, 2100 / title.length)), lineHeight: 0.95, maxWidth: wide ? "62%" : "66%" }}>
          {title}
        </div>
      </div>
      {/* Portrait cluster: you + your #1 creator (generated art when photos are hidden or unavailable) */}
      <div className="absolute" style={{ right: px(80), top: px(60), width: px(250), height: px(260) }}>
        <div className="absolute" style={{ right: 0, top: 0 }}>
          <Portrait who={selfRef(d.name, d.ownerUsername ?? null)} size={px(200)} frame="iridescent" hidden={d.prefs.hidePhotos} />
        </div>
        {d.stats.likes.topCreators.value?.[0] && (
          <div className="absolute" style={{ left: 0, bottom: 0, transform: "rotate(-8deg)" }}>
            <Portrait who={creatorRef(d.stats.likes.topCreators.value[0].name)} size={px(100)} frame="sticker" hidden={d.prefs.hidePhotos || d.prefs.hideUsernames} rank={1} />
          </div>
        )}
      </div>
      <div
        className="absolute grid"
        style={{
          left: px(70),
          right: px(70),
          top: px(wide ? 330 : 380),
          bottom: px(130),
          gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))`,
          gap: px(18),
          alignContent: "start",
        }}
      >
        {rows.map((r) => (
          <div
            key={r.label}
            className="flex items-center"
            style={{ background: theme.fg === "#FFFFFF" ? "rgba(255,255,255,.1)" : "rgba(255,255,255,.55)", border: `${px(4)}px solid ${C.ink}`, borderRadius: px(26), padding: `${px(16)}px ${px(22)}px`, gap: px(18) }}
          >
            <span className="flex shrink-0 items-center justify-center rounded-full font-bold text-ink" style={{ background: r.color, width: px(64), height: px(64), fontSize: px(32) }}>
              {r.icon}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-sans font-semibold" style={{ fontSize: px(26), opacity: 0.8 }}>
                {r.label}
              </span>
              <span className="block truncate font-grotesk font-extrabold" style={{ fontSize: px(46), lineHeight: 1.05, fontFamily: r.label === "Top emoji" ? EMOJI_FONT : undefined }}>
                {r.value}
              </span>
            </span>
          </div>
        ))}
        {rows.length === 0 && <div style={{ fontSize: px(36) }}>Pick at least one stat to show.</div>}
      </div>
    </Frame>
  );
}

// ───────────────────────────── Meme / archetype cards ─────────────────────────────

function PersonaLayout({ size, art, eyebrow, title, caption, bullets, theme, badgeBg }: { size: Size; art: ReactNode; eyebrow: string; title: string; caption: string; bullets: string[]; theme: Theme; badgeBg: string }) {
  const u = unit(size);
  const px = (n: number) => n * u;
  const wide = size.w > size.h;
  const artW = Math.min(size.w * 0.4, size.h * 0.66);
  const artBox: CSSProperties = wide
    ? { left: px(110), top: (size.h - artW) / 2 - px(30), width: artW, height: artW }
    : { left: "50%", top: px(size.h > 1500 ? 200 : 110), width: px(size.h > 1500 ? 720 : size.h > 1200 ? 520 : 420), transform: "translateX(-50%)" };
  const textBox: CSSProperties = wide
    ? { left: artW + px(240), right: px(70), top: px(90), bottom: px(130), justifyContent: "center" }
    : { left: px(70), right: px(70), top: px(size.h > 1500 ? 1000 : size.h > 1200 ? 680 : 560), bottom: px(130) };
  return (
    <>
      <div className="absolute flex items-center justify-center" style={artBox}>
        <Starburst className="absolute" style={{ inset: "-6%" }} points={20} inner={0.72} fill={theme.accent} />
        <div className="relative w-full">{art}</div>
      </div>
      <div className="absolute flex flex-col" style={textBox}>
        <div className="font-grotesk font-extrabold uppercase" style={{ fontSize: px(32), textAlign: wide ? "left" : "center" }}>
          {eyebrow}
        </div>
        <div
          className="poster mx-auto"
          style={{ background: badgeBg, color: C.ink, border: `${px(6)}px solid ${C.ink}`, borderRadius: px(26), boxShadow: `${px(12)}px ${px(12)}px 0 ${C.ink}`, padding: `${px(12)}px ${px(34)}px`, fontSize: px(wide ? 110 : 112), lineHeight: 0.9, transform: "rotate(-3deg)", margin: wide ? `${px(18)}px 0` : `${px(18)}px auto`, width: "fit-content", maxWidth: "100%", textAlign: "center" }}
        >
          {title}
        </div>
        <div className="font-grotesk font-bold" style={{ fontSize: px(46), lineHeight: 1.05, textAlign: wide ? "left" : "center", marginTop: px(18) }}>
          {caption}
        </div>
        {bullets.length > 0 && (
          <ul className="flex flex-col font-sans font-semibold" style={{ fontSize: px(32), gap: px(8), marginTop: px(24), alignSelf: wide ? "flex-start" : "center" }}>
            {bullets.slice(0, 3).map((b) => (
              <li key={b} className="flex items-center" style={{ gap: px(14) }}>
                <span className="shrink-0 rounded-full bg-current" style={{ width: px(14), height: px(14) }} />
                {b}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

export function MemeShareCard({ d, size }: { d: StoryData; size: Size }) {
  const m = d.personality?.meme;
  if (!m) return <EmptyCard size={size} d={d} text="Not enough data for a meme personality." />;
  const p = m.profile;
  const theme: Theme = { id: "meme", name: p.title, bg: p.bg, fg: p.ink, accent: p.accent, alt: p.accent };
  return (
    <Frame size={size} theme={theme} d={d} deco={false}>
      <PersonaLayout
        size={size}
        theme={theme}
        art={<MemeCritter id={p.id} className="w-full drop-shadow-[10px_10px_0_rgba(20,16,25,.35)]" />}
        eyebrow="My meme personality"
        title={p.title}
        caption={p.caption}
        bullets={m.dimension.evidence.map((e) => `${e.label}: ${e.value}`)}
        badgeBg={C.acid}
      />
    </Frame>
  );
}

export function ArchetypeShareCard({ d, size }: { d: StoryData; size: Size }) {
  const a = d.personality?.archetype;
  if (!a) return <EmptyCard size={size} d={d} text="Not enough data for a personality." />;
  const p = a.profile;
  const dark = p.bg === C.ink || p.bg === C.volt || p.bg === C.violet;
  const theme: Theme = { id: "arch", name: p.title, bg: p.bg, fg: dark ? "#FFFFFF" : C.ink, accent: p.accent, alt: p.body };
  return (
    <Frame size={size} theme={theme} d={d} deco={false}>
      <Sparkle className="absolute" style={{ right: unit(size) * 90, top: unit(size) * 120, width: unit(size) * 110 }} fill={dark ? C.acid : C.ink} />
      <PersonaLayout
        size={size}
        theme={{ ...theme, accent: dark ? "rgba(255,255,255,.12)" : "rgba(255,255,255,.45)" }}
        art={<ArchetypeCritter id={p.id} className="w-full drop-shadow-[10px_10px_0_rgba(20,16,25,.3)]" />}
        eyebrow="My Instagram personality"
        title={p.title}
        caption=""
        bullets={p.bullets}
        badgeBg={p.body === C.cream ? C.acid : p.body}
      />
    </Frame>
  );
}

// ───────────────────────────── Friendship card ─────────────────────────────

export function FriendshipShareCard({ d, size, f, names, theme }: { d: StoryData; size: Size; f: FriendshipStats; names: FriendNames; theme: Theme }) {
  const u = unit(size);
  const px = (n: number) => n * u;
  const rows = friendRecapRows(f, names);
  const wide = size.w > size.h;
  const tall = size.h > 1500;
  return (
    <Frame size={size} theme={theme} d={d} deco={false}>
      <Flower className="absolute" style={{ right: px(-160), top: px(-160), width: px(480) }} colors={[theme.accent, theme.alt, C.cream]} />
      <div className="absolute text-center" style={wide ? { left: px(70), top: px(120), width: size.w * 0.38 } : { left: px(70), right: px(70), top: px(tall ? 170 : 80) }}>
        <div className="flex justify-center">
          <div style={{ transform: "rotate(-6deg)", position: "relative", zIndex: 1 }}>
            <Portrait who={selfRef(d.name, d.ownerUsername ?? null)} size={px(tall ? 230 : 170)} frame="sticker" hidden={d.prefs.hidePhotos} />
          </div>
          <div style={{ transform: "rotate(6deg)", marginLeft: px(-30) }}>
            <Portrait who={personRef(f.friend)} size={px(tall ? 230 : 170)} frame="sticker" hidden={d.prefs.hidePhotos || d.prefs.hideUsernames} rank={1} />
          </div>
        </div>
        <div className="grotesk" style={{ fontSize: px(tall ? 80 : 66), lineHeight: 0.95, marginTop: px(24) }}>
          {names.you} × {names.friend}
        </div>
        <div className="font-grotesk font-bold uppercase" style={{ fontSize: px(32), marginTop: px(8) }}>
          Friendship Wrapped {d.year}
        </div>
      </div>
      <div
        className="absolute"
        style={{
          ...(wide ? { left: size.w * 0.38 + px(130), right: px(70), top: px(90) } : { left: px(70), right: px(70), top: px(tall ? 720 : 470) }),
          background: C.cream,
          color: C.ink,
          border: `${px(6)}px solid ${C.ink}`,
          borderRadius: px(36),
          boxShadow: `${px(12)}px ${px(12)}px 0 ${C.ink}`,
          padding: `${px(10)}px ${px(40)}px`,
        }}
      >
        {rows.slice(0, tall ? 7 : wide ? 6 : 5).map((r) => (
          <div key={r.label} className="flex items-center justify-between" style={{ borderBottom: `${px(3)}px solid rgba(20,16,25,.12)`, padding: `${px(tall ? 22 : 15)}px 0`, gap: px(20) }}>
            <span className="font-sans font-medium" style={{ fontSize: px(32) }}>
              {r.label}
            </span>
            <span className="truncate font-grotesk font-extrabold" style={{ fontSize: px(42), fontFamily: r.label === "Top emoji" ? EMOJI_FONT : undefined }}>
              {r.value}
            </span>
          </div>
        ))}
      </div>
    </Frame>
  );
}

// ───────────────────────────── Roast card ─────────────────────────────

const TONE_STYLE: Record<Roast["tone"], { label: string; badge: string }> = {
  wholesome: { label: "Wholesome roast", badge: C.lav },
  funny: { label: "Funny roast", badge: C.acid },
  savage: { label: "Savage roast", badge: C.pink },
};

export function RoastCard({ d, size, roast, theme }: { d: StoryData; size: Size; roast: Roast; theme: Theme }) {
  const u = unit(size);
  const px = (n: number) => n * u;
  const wide = size.w > size.h;
  const t = TONE_STYLE[roast.tone];
  const len = roast.line.length;
  const lineSize = (wide ? 72 : size.h > 1500 ? 88 : 76) * (len > 110 ? 0.82 : 1);
  return (
    <Frame size={size} theme={theme} d={d}>
      <Waves className="absolute opacity-70" style={{ left: px(-80), bottom: px(90), width: px(800), height: px(260) }} />
      <div className="absolute flex flex-col justify-center" style={{ left: px(80), right: px(wide ? 420 : 80), top: px(110), bottom: px(150) }}>
        <div className="w-fit rounded-full font-grotesk font-extrabold uppercase text-ink" style={{ background: t.badge, border: `${px(4)}px solid ${C.ink}`, padding: `${px(8)}px ${px(26)}px`, fontSize: px(30) }}>
          🔥 {t.label}
        </div>
        <div className="flex items-baseline" style={{ gap: px(20), marginTop: px(36) }}>
          <span className="poster" style={{ fontSize: px(wide ? 170 : 190), lineHeight: 0.85, color: theme.fg === "#FFFFFF" ? theme.accent : theme.alt }}>
            {roast.stat}
          </span>
        </div>
        <div className="font-grotesk font-extrabold uppercase" style={{ fontSize: px(36), marginTop: px(8) }}>
          {roast.label}
        </div>
        <div className="font-grotesk font-bold" style={{ fontSize: px(lineSize), lineHeight: 1.04, marginTop: px(40) }}>
          “{roast.line}”
        </div>
      </div>
      {wide && <Ribbon className="absolute" style={{ right: px(-80), top: px(140), width: px(560) }} variant={1} />}
    </Frame>
  );
}

function EmptyCard({ size, d, text }: { size: Size; d: StoryData; text: string }) {
  return (
    <Frame size={size} theme={THEMES[3]} d={d}>
      <div className="absolute inset-0 flex items-center justify-center p-[10%] text-center font-grotesk font-extrabold" style={{ fontSize: unit(size) * 60 }}>
        {text}
      </div>
    </Frame>
  );
}
