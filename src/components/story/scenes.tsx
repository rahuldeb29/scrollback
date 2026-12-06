"use client";
/**
 * Choreographed Wrapped scenes. Every scene has an entrance, a suspense beat,
 * a dramatic reveal of its main number, supporting motion and a readable
 * resting state. In static mode (exports, "skip animation") each renders its
 * final frame immediately. All numbers come from computed Stats.
 */
import { motion } from "motion/react";
import { useEffect, type ReactNode } from "react";
import type { StoryData } from "@/lib/story";
import { hideName } from "@/lib/story";
import { MONTHS, MONTHS_LONG, dayKey, formatHour } from "@/lib/analytics/dates";
import { MEMES, type MemeId } from "@/lib/personality";
import { creatorRef, personRef, selfRef } from "@/lib/avatars/service";
import { play } from "@/lib/sound";
import { C, Checker, Flower, Hourglass, Logo, Moon, PixelHeart, Ribbon, Scribble, Sparkle, Starburst, Waves, starPath } from "../graphics/art";
import { MemeCritter } from "../graphics/critters";
import { Portrait } from "../graphics/portrait";
import { Chars, Counter, DrawPath, Float, Pop, RevealLines, Rise, Roller, Spin, fmt, rnd, usePhase, useStatic, useStoryClock } from "./primitives";
import { Confetti, Shell } from "./shell";

type SceneProps = { d: StoryData; actions?: ReactNode };

const hidePhotos = (d: StoryData) => d.prefs.hidePhotos || d.prefs.hideUsernames;

/** Plays a sound effect once when a phase is reached (never in static mode). */
function useCue(on: boolean, name: Parameters<typeof play>[0]) {
  const st = useStatic();
  // Exports render silently on a virtual clock: never fire UI sounds from them.
  const exporting = useStoryClock().forceMotion;
  useEffect(() => {
    if (on && !st && !exporting) play(name);
  }, [on, st, name, exporting]);
}

// ───────────────────────────── 1. Intro ─────────────────────────────

const TEASERS = [
  { t: "You liked.", c: C.pink },
  { t: "You scrolled.", c: C.acid },
  { t: "You lurked.", c: C.lav },
];

export function Intro({ d }: SceneProps) {
  // 0: ribbons sweep · 1: year · 2–4: teasers · 5: title
  const phase = usePhase([0.5, 1.6, 2.25, 2.9, 3.6]);
  useCue(phase === 1, "intro");
  const st = useStatic();
  const teaser = phase >= 2 && phase <= 4 ? TEASERS[phase - 2] : null;
  return (
    <Shell bg={C.ink} fg="#fff" d={d}>
      {/* Ribbons sweep across the dark */}
      <motion.div className="absolute -right-[260px] top-[200px] w-[1100px]" initial={st ? false : { x: 1400, rotate: 30 }} animate={{ x: 0, rotate: 12 }} transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1] }}>
        <Ribbon className="w-full" variant={1} />
      </motion.div>
      <motion.div className="absolute -left-[300px] bottom-[-120px] w-[900px]" initial={st ? false : { x: -1300, rotate: -20 }} animate={{ x: 0, rotate: 0 }} transition={{ duration: 1.8, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}>
        <Ribbon className="w-full" variant={0} />
      </motion.div>
      <motion.div className="absolute -left-[120px] bottom-[300px] w-[700px]" initial={st ? false : { scale: 0, rotate: -180 }} animate={{ scale: phase >= 5 ? 1 : 0.0001, rotate: 0 }} transition={{ type: "spring", stiffness: 60, damping: 14 }}>
        <Spin dur={40}>
          <Flower className="w-full" />
        </Spin>
      </motion.div>

      {/* The year, enormous, then it shrinks up into the header */}
      <motion.div
        className="poster-upright absolute inset-x-0 text-center text-acid"
        style={{ top: 560, fontSize: 470, lineHeight: 0.8, WebkitTextStroke: "0px" }}
        initial={false}
        animate={phase >= 5 ? { y: -500, scale: 0.28, opacity: 0 } : phase >= 2 ? { y: -260, scale: 0.55, opacity: 0.25 } : { y: 0, scale: 1, opacity: phase >= 1 ? 1 : 0 }}
        transition={{ type: "spring", stiffness: 90, damping: 18 }}
        aria-hidden
      >
        {phase >= 1 && <Chars text={String(d.year)} mode="elastic" stagger={0.08} />}
      </motion.div>

      {/* Teasers flash one at a time */}
      {teaser && (
        <motion.div key={teaser.t} className="poster absolute inset-x-[60px] top-[760px] text-center" style={{ fontSize: 196, color: teaser.c }} initial={{ scale: 1.6, opacity: 0, rotate: -6 }} animate={{ scale: 1, opacity: 1, rotate: -3 }} transition={{ type: "spring", stiffness: 260, damping: 18 }}>
          {teaser.t}
        </motion.div>
      )}

      {phase >= 5 && (
        <>
          <div className="absolute left-[80px] top-[120px] flex items-center gap-4 font-grotesk text-[44px] font-extrabold">
            <Logo className="h-[60px] w-[60px]" /> Scrollback <span className="ml-6 text-[36px] opacity-80">{d.year}</span>
          </div>
          <RevealLines className="absolute left-[70px] top-[330px] -rotate-3" lineClassName="poster text-[230px] text-white drop-shadow-[8px_8px_0_#141019]" lines={["Your", "Instagram", "Wrapped"]} />
          <Rise delay={0.6} className="absolute bottom-[200px] left-[90px] max-w-[620px] font-grotesk text-[52px] font-bold leading-[1.05]">
            A whole year of just one more reel. →
          </Rise>
          {d.name && (
            <Pop delay={0.8} rotate={4} className="absolute right-[80px] top-[230px]">
              <div className="flex items-center gap-4 rounded-full bg-acid py-2 pl-2 pr-7 font-grotesk text-[38px] font-extrabold text-ink">
                <Portrait who={selfRef(d.name, d.ownerUsername ?? null)} size={64} frame="plain" hidden={d.prefs.hidePhotos} />
                {d.name}
              </div>
            </Pop>
          )}
        </>
      )}
    </Shell>
  );
}

// ───────────────────────────── 3. Time ─────────────────────────────

export function Time({ d }: SceneProps) {
  const sc = d.stats.screen.value!;
  const phase = usePhase([2.2, 3.1, 3.9]);
  const hours = Math.round(sc.minutes / 60);
  return (
    <Shell bg={C.acid} d={d} label="Your time" footnote={d.stats.screen.status === "estimated" ? `Estimate: ${sc.perDay} min/day (entered by you) × ${d.stats.days} days.` : "Based on the screen time you entered."}>
      <Float className="absolute -right-[60px] top-[620px] w-[560px]" amp={20}>
        <motion.div initial={false} animate={{ rotate: phase >= 1 ? 194 : 14 }} transition={{ type: "spring", stiffness: 70, damping: 12 }}>
          <Hourglass className="w-full drop-shadow-[14px_14px_0_rgba(20,16,25,.25)]" />
        </motion.div>
      </Float>
      <div className="absolute left-[80px] top-[250px]">
        <div className="stat text-[250px]">
          <Counter value={sc.minutes} duration={2} />
        </div>
        <div className="grotesk text-[150px]">minutes</div>
      </div>
      {/* Minutes become hours, then days: each conversion stamps in */}
      <div className="absolute left-[80px] top-[800px] flex flex-col items-start gap-[26px]">
        {phase >= 1 && (
          <motion.div initial={{ x: -300, opacity: 0, rotate: -8 }} animate={{ x: 0, opacity: 1, rotate: -3 }} transition={{ type: "spring", stiffness: 220, damping: 18 }} className="rounded-[24px] border-[6px] border-ink bg-ink px-[34px] py-[10px] text-acid">
            <span className="stat text-[110px]">= {fmt(hours)}</span> <span className="grotesk text-[64px]">hours</span>
          </motion.div>
        )}
        {phase >= 2 && (
          <motion.div initial={{ x: -300, opacity: 0, rotate: 8 }} animate={{ x: 40, opacity: 1, rotate: 2 }} transition={{ type: "spring", stiffness: 220, damping: 18 }} className="rounded-[24px] border-[6px] border-ink bg-pink px-[34px] py-[10px]">
            <span className="stat text-[110px]">= {fmt(sc.days)}</span> <span className="grotesk text-[64px]">days</span>
          </motion.div>
        )}
      </div>
      <Sparkle className="absolute right-[90px] top-[200px] w-[80px]" />
      {phase >= 3 && (
        <Rise className="absolute bottom-[280px] left-[80px] max-w-[560px] font-grotesk text-[50px] font-bold leading-[1.05]">
          {sc.movies > 0 ? `That's ${fmt(sc.movies)} two-hour movies.` : "Time well scrolled."}
        </Rise>
      )}
    </Shell>
  );
}

// ───────────────────────────── 4. Likes ─────────────────────────────

export function Likes({ d }: SceneProps) {
  const v = d.stats.likes.total.value ?? 0;
  const perDay = d.stats.likes.avgPerActiveDay.value;
  const st = useStatic();
  const phase = usePhase([1.3, 3.2]);
  useCue(phase === 1, "pop");
  return (
    <Shell bg={C.lav} d={d} label="The double tap" footnote={d.stats.likes.total.note}>
      <Ribbon className="absolute -right-[330px] -top-[250px] w-[620px] rotate-[200deg] opacity-80" variant={1} />
      {/* Little hearts pop up everywhere, then rush into the big one */}
      {!st &&
        Array.from({ length: 22 }, (_, i) => {
          const x = 60 + rnd(i * 7.3 + 1) * 880;
          const y = 560 + rnd(i * 13.1 + 5) * 1000;
          return (
            <motion.div
              key={i}
              className="absolute w-[90px]"
              style={{ left: x, top: y }}
              initial={{ scale: 0, rotate: rnd(i + 9) * 60 - 30 }}
              animate={phase >= 1 ? { left: 540, top: 1010, scale: 0, opacity: 0 } : { scale: 0.6 + rnd(i + 3) * 0.8 }}
              transition={phase >= 1 ? { duration: 0.5, delay: rnd(i + 7) * 0.2, ease: [0.6, 0, 0.9, 0.4] } : { delay: i * 0.045, type: "spring", stiffness: 300, damping: 12 }}
            >
              <PixelHeart className="w-full" />
            </motion.div>
          );
        })}
      <motion.div className="absolute bottom-[330px] right-[60px] w-[640px]" initial={st ? false : { scale: 0, rotate: -30 }} animate={phase >= 1 ? { scale: [0, 1.18, 1], rotate: -6 } : { scale: 0, rotate: -30 }} transition={{ duration: 0.7, times: [0, 0.6, 1] }}>
        <motion.div animate={st ? undefined : { scale: [1, 1.05, 1] }} transition={{ duration: 0.9, repeat: Infinity, delay: 1.2 }}>
          <PixelHeart className="w-full drop-shadow-[16px_16px_0_rgba(20,16,25,.35)]" />
        </motion.div>
      </motion.div>
      <div className="absolute left-[80px] top-[250px]">
        <div className="stat text-[270px] leading-[0.9]">{phase >= 1 ? <Roller value={v} duration={1.5} /> : <span className="opacity-0">0</span>}</div>
        <div className="grotesk text-[150px]">likes</div>
      </div>
      {phase >= 2 && (
        <Rise className="absolute bottom-[200px] left-[80px] max-w-[440px] font-grotesk text-[50px] font-bold leading-[1.05]">
          Your thumb deserves a vacation.
          {perDay !== null && <span className="mt-4 block font-sans text-[32px] font-medium">~{fmt(perDay)} per active day</span>}
        </Rise>
      )}
    </Shell>
  );
}

// ───────────────────────────── 5. Reels ─────────────────────────────

const REEL_GRADS = [
  `linear-gradient(170deg, ${C.pink}, ${C.violet})`,
  `linear-gradient(170deg, ${C.acid}, ${C.tang})`,
  `linear-gradient(170deg, #3FE0FF, ${C.volt})`,
  `linear-gradient(170deg, ${C.lav}, ${C.pink})`,
  `linear-gradient(170deg, ${C.tang}, ${C.ink})`,
];

function ReelStrip({ phase }: { phase: number }) {
  const st = useStatic();
  const cards = Array.from({ length: 16 }, (_, i) => i);
  return (
    <div className="absolute right-[70px] top-[180px] h-[1180px] w-[420px] overflow-hidden rounded-[44px] border-[8px] border-ink bg-ink shadow-[16px_16px_0_rgba(20,16,25,.35)]">
      <motion.div
        className="flex flex-col gap-[16px] p-[16px]"
        initial={st ? false : { y: 0 }}
        animate={{ y: -(16 * 560) + 1180 + 300 }}
        transition={st ? { duration: 0 } : { duration: 2.6, ease: [0.55, 0, 0.1, 1] }}
      >
        {cards.map((i) => (
          <div key={i} className="relative h-[544px] w-full shrink-0 overflow-hidden rounded-[28px]" style={{ background: REEL_GRADS[i % REEL_GRADS.length] }}>
            <div className="absolute left-1/2 top-1/2 h-[120px] w-[120px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[6px] border-white/90 bg-white/20">
              <svg viewBox="0 0 24 24" className="h-full w-full p-[28px]">
                <path d="M8 5v14l11-7z" fill="#fff" />
              </svg>
            </div>
            <div className="absolute bottom-[30px] left-[24px] h-[16px] w-[200px] rounded-full bg-white/70" />
            <div className="absolute bottom-[60px] left-[24px] h-[16px] w-[140px] rounded-full bg-white/50" />
          </div>
        ))}
      </motion.div>
      {phase >= 1 && <motion.div className="absolute inset-0 bg-white" initial={{ opacity: 0.85 }} animate={{ opacity: 0 }} transition={{ duration: 0.5 }} />}
    </div>
  );
}

export function Reels({ d }: SceneProps) {
  const r = d.stats.reels;
  const projected = r.projectedAnnualViews.value;
  const value = projected ?? r.videoViews.value ?? 0;
  const label = projected !== null ? "videos a year*" : "videos watched";
  const foot = projected !== null ? `*Projected from ${r.coverageDays} days of viewing history. Includes reels and other videos.` : r.videoViews.note;
  const phase = usePhase([2.5, 3.6]);
  useCue(phase === 1, "reveal");
  return (
    <Shell bg={C.tang} d={d} label="Reel scrolling" footnote={foot}>
      <ReelStrip phase={phase} />
      <div className="absolute left-[80px] top-[280px] w-[480px]">
        {phase >= 1 ? (
          <motion.div initial={{ scale: 1.5, opacity: 0, y: 40 }} animate={{ scale: 1, opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 200, damping: 14 }} style={{ transformOrigin: "0% 100%" }}>
            <div className="stat whitespace-nowrap" style={{ fontSize: Math.min(170, 900 / Math.max(1, value.toLocaleString("en-US").length)) }}>
              <Counter value={value} duration={1.1} />
            </div>
            <div className="grotesk -rotate-2 text-[86px] leading-[0.95]">{label}</div>
          </motion.div>
        ) : (
          <div className="grotesk text-[90px] leading-[0.95]">
            <Chars text="Just one" stagger={0.05} />
            <br />
            <Chars text="more reel…" delay={0.4} stagger={0.05} />
          </div>
        )}
      </div>
      {/* Estimated thumb travel: a winding path drawn across the slide */}
      {phase >= 2 && r.thumbKm.value !== null && (
        <>
          <svg viewBox="0 0 600 560" className="absolute left-[40px] top-[790px] h-[560px] w-[600px]" aria-hidden>
            <DrawPath d="M40 40 C 260 -20, 520 60, 420 170 S 80 200, 120 320 S 520 300, 540 420 S 300 540, 80 500" stroke={C.ink} width={14} duration={1.6} />
            <circle cx="80" cy="500" r="22" fill={C.acid} stroke={C.ink} strokeWidth="8" />
          </svg>
          <Rise delay={0.4} className="absolute bottom-[260px] left-[80px] max-w-[560px] font-grotesk text-[46px] font-bold leading-[1.05]">
            At this pace your thumb could travel <span className="whitespace-nowrap bg-ink px-2 text-acid">≈{r.thumbKm.value} km</span> a year.
            <span className="mt-2 block font-sans text-[28px] font-medium">Estimate: projected videos × ~15 cm of swiping.</span>
          </Rise>
        </>
      )}
      {phase >= 2 && r.thumbKm.value === null && r.avgDailyViews.value !== null && (
        <Rise className="absolute bottom-[260px] left-[80px] max-w-[520px] font-grotesk text-[50px] font-bold leading-[1.05]">
          About {fmt(r.avgDailyViews.value)} a day.
        </Rise>
      )}
    </Shell>
  );
}

// ───────────────────────────── 6. Top creators (5 → 1) ─────────────────────────────

export function Creators({ d }: SceneProps) {
  const list = (d.stats.likes.topCreators.value ?? []).slice(0, 5);
  const total = d.stats.likes.total.value ?? 0;
  const n = list.length;
  const at = (i: number) => 0.4 + (n - 1 - i) * 0.75; // fifth place first, first place last
  const phase = usePhase([at(0) + 0.1]);
  useCue(phase === 1, "reveal");
  return (
    <Shell bg={C.violet} fg="#fff" d={d}>
      <Waves className="absolute -bottom-[40px] -left-[100px] h-[400px] w-[900px] opacity-70" />
      <div className="absolute left-[80px] top-[130px]">
        <div className="font-grotesk text-[44px] font-extrabold uppercase text-lav">Counting down</div>
        <div className="poster text-[150px] text-acid">Top creators</div>
      </div>
      <div className="absolute left-[60px] right-[60px] top-[420px] flex flex-col gap-[30px]">
        {list.map((c, i) => {
          const name = hideName(`@${c.name}`, d.prefs, `Creator #${i + 1}`);
          const first = i === 0;
          const share = total > 0 ? Math.round((c.count / total) * 1000) / 10 : null;
          return (
            <Rise key={c.name} delay={at(i)} y={160} className="relative">
              <div className={`flex items-center gap-[26px] rounded-[40px] ${first ? "border-[6px] border-ink bg-acid py-[22px] pl-[22px] pr-[34px] text-ink shadow-[12px_12px_0_#141019]" : "py-[6px]"}`}>
                <span className={`poster w-[120px] shrink-0 text-center ${first ? "text-[170px] text-ink" : "text-[140px] text-transparent [-webkit-text-stroke:4px_#E5FF32]"}`}>{i + 1}</span>
                <Portrait who={creatorRef(c.name)} size={first ? 160 : 130} frame={first ? "starburst" : "sticker"} accent={C.pink} hidden={hidePhotos(d)} rank={i + 1} reveal delay={at(i)} className={first ? "mx-[14px]" : undefined} />
                <div className="min-w-0 flex-1">
                  <div className={`font-grotesk font-extrabold leading-[1.02] ${first ? "line-clamp-2 break-all text-[56px]" : "truncate text-[52px]"}`}>{name}</div>
                  <div className="font-sans text-[34px] font-medium opacity-90">
                    {fmt(c.count)} likes{share !== null && share >= 0.5 ? ` · ${share}% of your likes` : ""}
                  </div>
                </div>
              </div>
            </Rise>
          );
        })}
      </div>
      {phase >= 1 && (
        <Pop className="absolute bottom-[170px] right-[70px]" rotate={-8}>
          <Starburst className="h-[250px] w-[250px]" points={14} inner={0.6} fill={C.pink} stroke={C.ink} strokeWidth={2}>
            <span className="poster text-center text-[62px] leading-[0.85] text-ink">
              No. 1
              <br />
              fan
            </span>
          </Starburst>
        </Pop>
      )}
    </Shell>
  );
}

// ───────────────────────────── 7. #1 creator, full screen ─────────────────────────────

export function Favourite({ d }: SceneProps) {
  const top = d.stats.likes.topCreators.value?.[0];
  const phase = usePhase([1.6]);
  if (!top) return null;
  const name = hideName(`@${top.name}`, d.prefs, "Your #1 creator");
  return (
    <Shell bg={C.ink} fg="#fff" d={d} label="Your #1 creator">
      <div className="poster pointer-events-none absolute -left-[30px] top-[180px] text-[900px] leading-none text-transparent [-webkit-text-stroke:6px_rgba(229,255,50,.35)]" aria-hidden>
        #1
      </div>
      <Ribbon className="absolute -left-[200px] top-[260px] w-[900px]" variant={0} />
      <Pop delay={0.15} className="absolute left-1/2 top-[400px] -translate-x-1/2">
        <Portrait who={creatorRef(top.name)} size={600} frame="iridescent" hidden={hidePhotos(d)} rank={1} reveal delay={0.3} />
      </Pop>
      <div className="absolute inset-x-[60px] top-[1120px] text-center">
        <div className="poster leading-[0.9] text-acid" style={{ fontSize: Math.min(130, Math.floor(2000 / Math.max(1, name.length))) }}>
          {phase >= 1 ? <Chars text={name} mode="drop" stagger={0.03} /> : null}
        </div>
        {phase >= 1 && (
          <Rise delay={0.5} className="mt-8 font-grotesk text-[58px] font-bold">
            You double-tapped them <span className="stat text-pink">{fmt(top.count)}</span> times.
          </Rise>
        )}
      </div>
      <Sparkle fill={C.acid} className="absolute right-[120px] top-[380px] w-[110px]" />
      <Sparkle fill={C.pink} className="absolute left-[120px] top-[1000px] w-[70px]" />
    </Shell>
  );
}

// ───────────────────────────── 8. Bestie ─────────────────────────────

function bestieLine(n: number) {
  if (n >= 10_000) return "Basically a full-time conversation.";
  if (n >= 3_000) return "That's a part-time job in DMs.";
  if (n >= 500) return "Certified group of two.";
  return "Small chat. Big energy.";
}

/** Abstract message bubbles: typing dots and reaction glyphs only, never message text. */
const BUBBLES = ["•••", "♥", "!!", "•••", "☺", "?!", "•••", "♥♥"];

export function Bestie({ d }: SceneProps) {
  const top = d.stats.messages.topPeople.value?.[0];
  const phase = usePhase([2.6, 3.3]);
  useCue(phase === 1, "reveal");
  const st = useStatic();
  if (!top) return null;
  const name = hideName(top.name, d.prefs, "Your bestie");
  return (
    <Shell bg={C.cream} d={d}>
      <div className="absolute left-[80px] right-[260px] top-[130px] font-grotesk text-[60px] font-extrabold uppercase leading-[0.95]">
        {phase >= 1 ? (
          <>
            Your
            <br />
            Instagram bestie
          </>
        ) : (
          <Chars text="Someone was always in your DMs…" stagger={0.025} />
        )}
      </div>
      {/* Bubbles drift around the mystery portrait */}
      {!st &&
        BUBBLES.map((b, i) => {
          const angle = (i / BUBBLES.length) * Math.PI * 2;
          const rx = 400;
          const ry = 420;
          return (
            <motion.div
              key={i}
              className={`absolute rounded-[40px] border-[5px] border-ink px-[30px] py-[10px] font-grotesk text-[46px] font-extrabold ${i % 2 ? "rounded-br-[8px] bg-acid" : "rounded-bl-[8px] bg-pink"}`}
              style={{ left: 470 + Math.cos(angle) * rx, top: 680 + Math.sin(angle) * ry }}
              initial={{ scale: 0, opacity: 0 }}
              animate={phase >= 1 ? { scale: 0, opacity: 0, left: 500, top: 690 } : { scale: 1, opacity: 1, y: [0, -24, 0] }}
              transition={phase >= 1 ? { duration: 0.35, ease: "easeIn" } : { delay: 0.2 + i * 0.18, type: "spring", stiffness: 260, damping: 14, y: { duration: 1.6, repeat: Infinity, delay: i * 0.2 } }}
            >
              {b}
            </motion.div>
          );
        })}
      <div className="absolute left-1/2 top-[380px] -translate-x-1/2">
        <motion.div initial={false} animate={{ scale: phase >= 1 ? 1 : 0.86 }} transition={{ type: "spring", stiffness: 200, damping: 12 }}>
          <Portrait who={personRef(top.name)} size={600} frame="starburst" accent={C.pink} hidden={hidePhotos(d)} rank={1} reveal delay={2.4} />
        </motion.div>
        {phase < 1 && !st && (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="poster text-[300px] text-ink/80">?</span>
          </div>
        )}
      </div>
      {phase >= 1 && (
        <div className="absolute inset-x-[60px] top-[1100px] text-center">
          <div className="truncate font-grotesk text-[70px] font-extrabold">
            <Chars text={name} mode="elastic" stagger={0.04} />
          </div>
          {phase >= 2 && (
            <Rise>
              <div className="stat mt-2 text-[220px]">
                <Roller value={top.count} duration={1.2} />
              </div>
              <div className="grotesk -mt-2 text-[86px]">messages</div>
              <div className="mt-4 font-sans text-[42px] font-medium">{bestieLine(top.count)}</div>
            </Rise>
          )}
        </div>
      )}
      {phase >= 2 && <Confetti count={36} colors={[C.pink, C.acid, C.violet, C.ink]} />}
      <Scribble className="absolute bottom-[150px] right-[70px] w-[240px] rotate-[-20deg]" />
    </Shell>
  );
}

// ───────────────────────────── 9. Top five people ─────────────────────────────

export function Top5({ d }: SceneProps) {
  const list = (d.stats.messages.topPeople.value ?? []).slice(0, 5);
  const max = list[0]?.count ?? 1;
  const st = useStatic();
  return (
    <Shell bg={C.tang} d={d} label="Your top five people">
      <Checker className="absolute -bottom-[330px] -right-[330px] h-[640px] w-[640px] rotate-12" a={C.ink} b={C.cream} cols={6} rows={6} />
      <div className="absolute left-[70px] right-[80px] top-[280px] flex flex-col gap-[44px]">
        {list.map((p, i) => (
          <Rise key={p.name} delay={0.12 * i} className="relative">
            <div className="flex items-center gap-[26px]">
              <span className="poster w-[100px] shrink-0 text-center text-[160px] text-cream [-webkit-text-stroke:5px_#141019]">{i + 1}</span>
              <Portrait who={personRef(p.name)} size={130} frame="sticker" hidden={hidePhotos(d)} rank={i + 1} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-grotesk text-[58px] font-extrabold leading-none">{hideName(p.name, d.prefs, `Friend #${i + 1}`)}</div>
                <motion.div
                  className="mt-3 h-[26px] origin-left rounded-full border-[4px] border-ink bg-cream"
                  style={{ width: `${Math.max(12, (p.count / max) * 100)}%` }}
                  initial={st ? false : { scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ delay: 0.4 + i * 0.12, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                />
                <div className="mt-2 font-sans text-[34px] font-semibold">{fmt(p.count)} messages</div>
              </div>
            </div>
          </Rise>
        ))}
      </div>
    </Shell>
  );
}

// ───────────────────────────── 10. Emoji ─────────────────────────────

const EMOJI_FONT = { fontFamily: "'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif" };

export function Emoji({ d }: SceneProps) {
  const st = useStatic();
  const list = d.stats.messages.topEmojis.value ?? [];
  const top = list[0];
  const phase = usePhase([1.4]);
  if (!top) return null;
  // A different treatment per emoji: orbit, rain or spiral.
  const treatment = Array.from(top.name).reduce((s, ch) => s + ch.codePointAt(0)!, 0) % 3;
  return (
    <Shell bg={C.volt} fg="#fff" d={d} label="Emoji of the year">
      <div className="absolute left-1/2 top-[260px] h-[820px] w-[820px] -translate-x-1/2">
        <Spin className="absolute inset-0" dur={28}>
          <Starburst className="h-full w-full" points={16} inner={0.7} fill={C.acid} />
        </Spin>
        {!st &&
          Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2;
            const orbit = treatment === 0;
            const rain = treatment === 1;
            return (
              <motion.span
                key={i}
                className="absolute left-1/2 top-1/2 text-[90px] leading-none"
                style={EMOJI_FONT}
                initial={rain ? { x: (rnd(i) - 0.5) * 900, y: -900, opacity: 0 } : { x: 0, y: 0, scale: 0 }}
                animate={
                  rain
                    ? { y: [-900, 520 + rnd(i + 2) * 300], opacity: [0, 1, 1, 0], rotate: rnd(i) * 360 }
                    : orbit
                      ? { x: Math.cos(a) * 470 - 45, y: Math.sin(a) * 470 - 45, scale: [0, 1.3, 1], rotate: [0, 360] }
                      : { x: Math.cos(a + i) * (180 + i * 28) - 45, y: Math.sin(a + i) * (180 + i * 28) - 45, scale: [0, 1], rotate: i * 30 }
                }
                transition={rain ? { delay: i * 0.12, duration: 1.6, ease: "easeIn", repeat: Infinity, repeatDelay: 0.6 } : { delay: 0.3 + i * 0.05, duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
                aria-hidden
              >
                {top.name}
              </motion.span>
            );
          })}
        <motion.div className="absolute inset-0 flex items-center justify-center" initial={st ? false : { scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.2, type: "spring", stiffness: 180, damping: 9 }}>
          <motion.span className="block text-[420px] leading-none" style={EMOJI_FONT} animate={st ? undefined : { rotate: [-6, 6, -6], scale: [1, 1.06, 1] }} transition={{ duration: 2.4, repeat: Infinity }}>
            {top.name}
          </motion.span>
        </motion.div>
      </div>
      <div className="absolute left-[80px] top-[1140px]">
        <div className="grotesk text-[80px]">You used this</div>
        <div className="stat text-[170px] text-acid">{phase >= 1 ? <Roller value={top.count} duration={1} /> : " "} times.</div>
        {phase >= 1 && <Rise className="mt-4 font-sans text-[44px]">{top.name === "😭" || top.name === "😂" || top.name === "💀" ? "A very expressive year." : "It said everything you couldn't."}</Rise>}
      </div>
      <div className="absolute bottom-[180px] left-[80px] flex gap-[30px] text-[70px]">
        {list.slice(1, 5).map((e, i) => (
          <Pop key={e.name} delay={1.6 + i * 0.1} className="flex flex-col items-center">
            <span style={EMOJI_FONT}>{e.name}</span>
            <span className="font-grotesk text-[28px] font-bold">{fmt(e.count)}</span>
          </Pop>
        ))}
      </div>
    </Shell>
  );
}

// ───────────────────────────── 11. Peak hour clock ─────────────────────────────

function hourCopy(h: number) {
  if (h <= 4) return "Apparently, sleep was optional.";
  if (h <= 9) return "Early bird gets the feed.";
  if (h <= 14) return "Lunch break? More like scroll break.";
  if (h <= 19) return "The afternoon slump, documented.";
  return "Prime time, every time.";
}

export function AfterHours({ d }: SceneProps) {
  const h = d.stats.activity.peakHour.value ?? 0;
  const late = d.stats.activity.lateNightPct.value;
  const night = h <= 5 || h >= 20;
  const st = useStatic();
  const phase = usePhase([2.4]);
  useCue(phase === 1, "pop");
  const hourAngle = (h % 12) * 30;
  const bg = night ? C.ink : C.volt;
  return (
    <Shell bg={bg} fg="#fff" d={d} label={night ? "After hours" : "Peak hours"}>
      {night ? (
        <>
          <Float className="absolute right-[80px] top-[230px] w-[260px]" amp={20} dur={6}>
            <Moon className="w-full" />
          </Float>
          {Array.from({ length: 14 }, (_, i) => (
            <motion.div key={i} className="absolute" style={{ left: 60 + rnd(i) * 960, top: 200 + rnd(i + 20) * 700, width: 26 + rnd(i + 5) * 40 }} animate={st ? undefined : { opacity: [0.2, 1, 0.2], scale: [0.7, 1.1, 0.7] }} transition={{ duration: 1.8 + rnd(i) * 2, repeat: Infinity, delay: rnd(i + 3) * 2 }}>
              <Sparkle fill={i % 3 ? "#fff" : C.acid} className="w-full" />
            </motion.div>
          ))}
          <Waves className="absolute -left-[200px] bottom-[260px] h-[420px] w-[800px] rotate-[-14deg] opacity-70" colors={[C.pink, C.volt, C.violet, C.acid]} />
        </>
      ) : (
        <div className="absolute right-[40px] top-[180px] h-[360px] w-[360px]">
          <Spin className="absolute inset-0" dur={18}>
            <Starburst className="h-full w-full" points={18} inner={0.55} fill={C.acid} />
          </Spin>
          <div className="absolute inset-[90px] rounded-full border-[6px] border-ink bg-tang" />
        </div>
      )}
      {/* The clock: hands spin through the day before landing on the peak hour */}
      <div className="absolute left-[80px] top-[300px] h-[560px] w-[560px] rounded-full border-[10px] border-ink bg-cream shadow-[16px_16px_0_rgba(0,0,0,.35)]">
        {Array.from({ length: 12 }, (_, i) => (
          <div key={i} className="absolute left-1/2 top-1/2 h-[250px] w-[10px] -translate-x-1/2 origin-top" style={{ transform: `rotate(${i * 30 + 180}deg)` }}>
            <div className={`absolute bottom-0 w-full rounded-full bg-ink ${i % 3 === 0 ? "h-[50px]" : "h-[26px]"}`} />
          </div>
        ))}
        <motion.div className="absolute left-1/2 top-1/2 h-[170px] w-[22px] origin-bottom rounded-full bg-ink" style={{ x: "-50%", y: "-100%" }} initial={st ? false : { rotate: 0 }} animate={{ rotate: 720 + hourAngle }} transition={{ duration: 2.4, ease: [0.3, 0, 0.1, 1] }} />
        <motion.div className="absolute left-1/2 top-1/2 h-[230px] w-[14px] origin-bottom rounded-full bg-pink" style={{ x: "-50%", y: "-100%" }} initial={st ? false : { rotate: 0 }} animate={{ rotate: 12 * 360 }} transition={{ duration: 2.4, ease: [0.3, 0, 0.1, 1] }} />
        <div className="absolute left-1/2 top-1/2 h-[46px] w-[46px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[6px] border-ink bg-acid" />
      </div>
      <div className="absolute left-[80px] top-[920px]">
        <div className="poster-upright text-[300px] leading-[0.85]">{phase >= 1 ? <Chars text={formatHour(h)} mode="elastic" stagger={0.05} /> : " "}</div>
        <div className="mt-6 font-grotesk text-[68px] font-bold leading-none">Your peak activity hour.</div>
      </div>
      {phase >= 1 && (
        <Rise delay={0.4} className="absolute bottom-[200px] left-[90px] max-w-[760px] font-sans text-[44px]">
          {hourCopy(h)}
          {late !== null && late > 0 && <span className="mt-3 block text-[34px] opacity-80">{late}% of your activity happened between midnight and 5 AM.</span>}
        </Rise>
      )}
    </Shell>
  );
}

// ───────────────────────────── 12. Activity heatmap ─────────────────────────────

export function Activity({ d }: SceneProps) {
  const a = d.stats.activity;
  const daily = a.daily;
  const max = Math.max(1, ...Object.values(daily));
  const year = d.year;
  const st = useStatic();
  const busiest = a.mostActiveMonth.value;
  const phase = usePhase([2.7]);
  const month = (m: number) => {
    const first = new Date(year, m, 1);
    const daysIn = new Date(year, m + 1, 0).getDate();
    const offset = (first.getDay() + 6) % 7;
    const cells: ReactNode[] = [];
    for (let i = 0; i < offset; i++) cells.push(<div key={`o${i}`} />);
    for (let day = 1; day <= daysIn; day++) {
      const k = dayKey(new Date(year, m, day).getTime());
      const v = daily[k] ?? 0;
      const t = v / max;
      const bg = v === 0 ? "rgba(255,255,255,.35)" : t < 0.25 ? C.lav : t < 0.5 ? "#B07CFF" : t < 0.75 ? C.violet : C.volt;
      cells.push(<div key={k} className="aspect-square rounded-[4px]" style={{ background: bg }} />);
    }
    return cells;
  };
  return (
    <Shell bg={C.pink} d={d} label="Your activity">
      <div className="absolute inset-x-[70px] top-[250px] grid grid-cols-4 gap-x-[30px] gap-y-[34px]">
        {Array.from({ length: 12 }, (_, m) => {
          const hot = phase >= 1 && busiest === m;
          return (
            <motion.div
              key={m}
              className="relative rounded-[14px] p-[8px]"
              initial={st ? false : { opacity: 0, y: 40, rotateX: -60 }}
              animate={{ opacity: 1, y: 0, rotateX: 0, scale: hot ? 1.12 : 1 }}
              transition={{ delay: st ? 0 : 0.2 + m * 0.17, type: "spring", stiffness: 160, damping: 16 }}
              style={{ outline: hot ? `6px solid ${C.ink}` : undefined, background: hot ? C.acid : undefined, zIndex: hot ? 2 : 1 }}
            >
              <div className="mb-2 font-grotesk text-[34px] font-bold">{MONTHS[m]}</div>
              <div className="grid grid-cols-7 gap-[5px]">{month(m)}</div>
              {hot && (
                <Pop className="absolute -right-[30px] -top-[40px]" rotate={10}>
                  <div className="rounded-full border-[4px] border-ink bg-ink px-[18px] py-[4px] font-grotesk text-[28px] font-extrabold uppercase text-acid">Busiest</div>
                </Pop>
              )}
            </motion.div>
          );
        })}
      </div>
      <Rise delay={2.2} className="absolute inset-x-[80px] bottom-[220px]">
        <div className="flex items-end gap-[50px] border-b-[5px] border-ink pb-[30px]">
          <div>
            <div className="stat text-[150px]">
              <Counter value={a.activeDays.value ?? 0} />
            </div>
            <div className="font-grotesk text-[40px] font-bold">Active days</div>
          </div>
          <div className="h-[150px] w-[5px] bg-ink" />
          <div>
            <div className="stat text-[150px]">
              <Counter value={a.longestStreak.value?.days ?? 0} />
            </div>
            <div className="font-grotesk text-[40px] font-bold">Longest streak</div>
          </div>
        </div>
        {busiest !== null && (
          <div className="mt-[30px]">
            <div className="grotesk text-[100px]">{MONTHS_LONG[busiest]}</div>
            <div className="font-sans text-[38px]">Your most active month.</div>
          </div>
        )}
      </Rise>
    </Shell>
  );
}

// ───────────────────────────── 18. Meme personality ─────────────────────────────

type MemeReveal = "zoom" | "spin" | "drop" | "shake" | "glitch" | "float";
const MEME_REVEAL: Record<MemeId, MemeReveal> = {
  "chill-guy": "float",
  "meme-dealer": "spin",
  "yapping-cat": "shake",
  "side-eye-cat": "glitch",
  "midnight-scroller": "float",
  "the-collector": "drop",
  "dramatic-cat": "shake",
  "main-character": "zoom",
  "keyboard-warrior": "glitch",
  "loyal-bestie": "zoom",
  "reaction-machine": "spin",
  "social-butterfly": "drop",
};

function critterMotion(kind: MemeReveal) {
  switch (kind) {
    case "spin":
      return { initial: { scale: 0, rotate: -720 }, animate: { scale: 1, rotate: 0 }, transition: { type: "spring" as const, stiffness: 90, damping: 12 } };
    case "drop":
      return { initial: { y: -1400, rotate: 20 }, animate: { y: 0, rotate: 0 }, transition: { type: "spring" as const, stiffness: 160, damping: 10 } };
    case "shake":
      return { initial: { scale: 0.2 }, animate: { scale: 1, rotate: [0, -10, 10, -8, 8, -4, 0] }, transition: { duration: 0.9 } };
    case "glitch":
      return { initial: { x: -60, skewX: 30, opacity: 0 }, animate: { x: [-60, 40, -20, 0], skewX: [30, -20, 10, 0], opacity: [0, 1, 0.4, 1] }, transition: { duration: 0.6, ease: "linear" as const } };
    case "float":
      return { initial: { y: 300, opacity: 0, scale: 0.8 }, animate: { y: 0, opacity: 1, scale: 1 }, transition: { duration: 1.4, ease: [0.16, 1, 0.3, 1] as const } };
    default:
      return { initial: { scale: 3, opacity: 0 }, animate: { scale: 1, opacity: 1 }, transition: { type: "spring" as const, stiffness: 120, damping: 14 } };
  }
}

export function MemeCard({ d, compact }: { d: StoryData; compact?: boolean }) {
  const m = d.personality!.meme!;
  const p = m.profile;
  const st = useStatic();
  const mo = critterMotion(MEME_REVEAL[p.id]);
  return (
    <div className="absolute inset-0" style={{ background: p.bg, color: p.ink }}>
      <Spin className="absolute left-1/2 top-[230px] h-[780px] w-[780px] -translate-x-1/2" dur={40}>
        <Starburst className="h-full w-full" points={20} inner={0.7} fill={p.accent} />
      </Spin>
      <motion.div className="absolute left-1/2 top-[300px] w-[640px] -translate-x-1/2" initial={st ? false : mo.initial} animate={mo.animate} transition={mo.transition}>
        <MemeCritter id={p.id} className="w-full drop-shadow-[14px_14px_0_rgba(20,16,25,.35)]" />
      </motion.div>
      <Pop delay={0.45} rotate={-5} className="absolute inset-x-[50px] top-[1020px]">
        <div className="mx-auto w-fit max-w-full rounded-[28px] border-[6px] border-ink bg-acid px-[44px] py-[18px] text-center shadow-[12px_12px_0_#141019]">
          <span className="poster block text-[130px] leading-[0.9] text-ink">{p.title}</span>
        </div>
      </Pop>
      <Rise delay={0.75} className="absolute inset-x-[90px] top-[1290px]">
        <div className="text-center font-grotesk text-[56px] font-bold leading-[1.05]">{p.caption}</div>
        {!compact && (
          <ul className="mt-[40px] flex flex-col gap-[16px] font-sans text-[38px] font-semibold">
            {m.dimension.evidence.map((e, i) => (
              <motion.li key={e.label} className="flex items-center gap-[20px]" initial={st ? false : { x: -80, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 1 + i * 0.15 }}>
                <span className="h-[18px] w-[18px] shrink-0 rounded-full" style={{ background: p.ink }} />
                {e.label}: <span className="font-extrabold">{e.value}</span>
              </motion.li>
            ))}
          </ul>
        )}
      </Rise>
    </div>
  );
}

/** Slot machine of meme silhouettes that slows down before the reveal. */
function MemeSlots({ final }: { final: MemeId }) {
  const ids = Object.keys(MEMES).filter((x) => x !== final) as MemeId[];
  const reel = [...ids, ...ids, final];
  const H = 620;
  return (
    <div className="absolute left-1/2 top-[880px] h-[620px] w-[560px] -translate-x-1/2 overflow-hidden rounded-[40px] border-[8px] border-white bg-white/10">
      <motion.div initial={{ y: 0 }} animate={{ y: -(reel.length - 1) * H }} transition={{ duration: 2.6, ease: [0.2, 0.6, 0.05, 1] }}>
        {reel.map((id, i) => (
          <div key={i} className="flex h-[620px] w-full items-center justify-center" style={{ background: MEMES[id].bg }}>
            <MemeCritter id={id} className="w-[440px] brightness-0" />
          </div>
        ))}
      </motion.div>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/50" />
    </div>
  );
}

export function Meme({ d }: SceneProps) {
  const m = d.personality?.meme;
  // 0: habits line · 1: alter ego line · 2: slot machine · 3: burst reveal
  const phase = usePhase([1.7, 3.2, 6.0]);
  useCue(phase === 3, "reveal");
  useCue(phase === 3, "confetti");
  const st = useStatic();
  if (!m) return null;
  return (
    <Shell bg={phase < 3 ? C.ink : m.profile.bg} fg={phase < 3 ? "#fff" : m.profile.ink} d={d} label="Your meme personality" footnote={phase === 3 ? "Just for fun — based on your activity, not science." : undefined}>
      {phase < 3 && (
        <>
          <Ribbon className="absolute -right-[260px] top-[260px] w-[900px]" variant={1} />
          <div className="absolute inset-x-[80px] top-[330px]">
            <RevealLines
              key={phase === 0 ? "a" : "b"}
              lineClassName="poster text-[140px]"
              lines={phase === 0 ? ["Your Instagram", "habits say a lot", "about you…"] : ["We found", "your internet", "alter ego."]}
            />
          </div>
          {phase >= 2 && <MemeSlots final={m.profile.id} />}
        </>
      )}
      {phase === 3 && (
        <>
          {!st && (
            <motion.div className="pointer-events-none absolute inset-0 z-20" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.6 }} style={{ background: "#fff" }} />
          )}
          {!st && (
            <motion.svg viewBox="0 0 100 100" className="pointer-events-none absolute left-1/2 top-[640px] z-10 h-[300px] w-[300px] -translate-x-1/2 -translate-y-1/2" initial={{ scale: 0, opacity: 1 }} animate={{ scale: 12, opacity: 0 }} transition={{ duration: 0.9, ease: "easeOut" }} aria-hidden>
              <path d={starPath(16, 0.5)} fill={m.profile.accent} />
            </motion.svg>
          )}
          <MemeCard d={d} />
          {!st && <Confetti />}
        </>
      )}
    </Shell>
  );
}

// ───────────────────────────── 20. Recap ─────────────────────────────

export function recapRows(d: StoryData): { icon: string; label: string; value: string; color: string }[] {
  const s = d.stats;
  const p = d.prefs;
  const rows: { icon: string; label: string; value: string; color: string }[] = [];
  const add = (icon: string, label: string, value: string | null, color: string) => value && rows.push({ icon, label, value, color });
  add("♥", "Likes", s.likes.total.value !== null ? fmt(s.likes.total.value) : null, C.pink);
  if (!p.hideMessages) add("✉", "Messages sent", s.messages.sent.value !== null ? fmt(s.messages.sent.value) : null, C.lav);
  add("▶", s.reels.projectedAnnualViews.value !== null ? "Videos / year (est.)" : "Videos watched", s.reels.projectedAnnualViews.value !== null ? fmt(s.reels.projectedAnnualViews.value) : s.reels.videoViews.value ? fmt(s.reels.videoViews.value) : null, C.tang);
  add("❏", "Saved posts", s.content.saved.value !== null ? fmt(s.content.saved.value) : null, C.acid);
  if (!p.hideScreenTime) add("◷", "Screen time (est.)", s.screen.value ? `${fmt(s.screen.value.minutes)} min` : null, C.volt);
  const tc = s.likes.topCreators.value?.[0];
  add("★", "Top creator", tc ? hideName(`@${tc.name}`, p, "Hidden") : null, C.pink);
  if (!p.hideMessages) add("☺", "Top emoji", s.messages.topEmojis.value?.[0]?.name ?? null, C.acid);
  add("☾", "Peak hour", s.activity.peakHour.value !== null ? formatHour(s.activity.peakHour.value) : null, C.lav);
  if (!p.hideFollowers) add("◎", "Followers", s.social.followers.value !== null ? fmt(s.social.followers.value) : null, C.tang);
  if (d.personality?.meme) add("✦", "Meme personality", d.personality.meme.profile.title, C.acid);
  return rows.slice(0, 9);
}

export function Recap({ d }: SceneProps) {
  const rows = recapRows(d).slice(0, 8);
  const st = useStatic();
  const tc = d.stats.likes.topCreators.value?.slice(0, 3) ?? [];
  const meme = d.personality?.meme?.profile;
  return (
    <Shell bg={C.ink} fg="#fff" d={d}>
      <Ribbon className="absolute -bottom-[240px] -right-[240px] w-[820px] -rotate-6" variant={0} />
      <Waves className="absolute -left-[100px] top-[1560px] h-[300px] w-[700px] opacity-50" />
      <div className="absolute left-[80px] top-[110px] flex items-center gap-4 font-grotesk text-[40px] font-extrabold">
        <Logo className="h-[52px] w-[52px]" /> Scrollback <span className="ml-3 opacity-70">{d.year}</span>
      </div>
      {/* Portrait cluster: you, plus your top creators */}
      <div className="absolute right-[80px] top-[190px] h-[440px] w-[400px]">
        <Pop delay={0.1} className="absolute right-[40px] top-[20px]">
          <Portrait who={selfRef(d.name, d.ownerUsername ?? null)} size={250} frame="iridescent" hidden={d.prefs.hidePhotos} />
        </Pop>
        {tc.map((c, i) => (
          <Pop key={c.name} delay={0.35 + i * 0.12} rotate={i % 2 ? 8 : -8} className="absolute" style={{ left: 30 + i * 120, top: 330 }}>
            <Portrait who={creatorRef(c.name)} size={96} frame="sticker" hidden={hidePhotos(d)} rank={i + 1} />
          </Pop>
        ))}
      </div>
      <div className="absolute left-[80px] right-[520px] top-[230px]">
        <RevealLines lineClassName="poster text-[130px] leading-[0.86] text-acid" lines={[d.name ? `${d.name.split(" ")[0]}'s` : "My", "year in", "numbers"]} />
      </div>
      <div className="absolute inset-x-[80px] top-[720px] grid grid-cols-2 gap-x-[40px] gap-y-[22px]">
        {rows.map((r, i) => (
          <motion.div
            key={r.label}
            className="flex min-w-0 flex-col rounded-[28px] border-[4px] border-white/15 px-[28px] py-[18px]"
            initial={st ? false : { y: 90, opacity: 0, rotateX: -50 }}
            animate={{ y: 0, opacity: 1, rotateX: 0 }}
            transition={{ delay: 0.5 + i * 0.12, type: "spring", stiffness: 160, damping: 16 }}
          >
            <span className="flex items-center gap-[14px] font-sans text-[28px] font-semibold opacity-80">
              <span className="flex h-[40px] w-[40px] items-center justify-center rounded-full text-[22px] font-bold text-ink" style={{ background: r.color }}>
                {r.icon}
              </span>
              {r.label}
            </span>
            <span className={`mt-[6px] truncate font-grotesk font-extrabold leading-none tracking-tight ${r.value.length > 11 ? "text-[46px]" : "text-[60px]"}`}>{r.value}</span>
          </motion.div>
        ))}
      </div>
      {meme && (
        <Pop delay={1.6} rotate={-4} className="absolute bottom-[150px] left-[80px] right-[80px]">
          <div className="flex items-center gap-[24px] rounded-[30px] border-[6px] border-ink px-[24px] py-[14px] shadow-[10px_10px_0_#000]" style={{ background: meme.bg, color: meme.ink }}>
            <MemeCritter id={meme.id} className="h-[130px] w-[130px] shrink-0" />
            <div className="min-w-0">
              <div className="font-grotesk text-[28px] font-extrabold uppercase opacity-80">Meme personality</div>
              <div className="poster truncate text-[84px] leading-[0.9]">{meme.title}</div>
            </div>
          </div>
        </Pop>
      )}
      <Sparkle fill={C.pink} className="absolute right-[90px] top-[560px] w-[70px]" />
    </Shell>
  );
}

