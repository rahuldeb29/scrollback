"use client";
import { motion, useInView, useMotionValue, useSpring, useTransform, type MotionValue } from "motion/react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { computeStats, defaultYear } from "@/lib/analytics";
import { classify, MEMES, type MemeId } from "@/lib/personality";
import { buildSlides, type StoryData } from "@/lib/story";
import { loadDemoArchive } from "@/lib/store";
import type { NormalizedArchive } from "@/lib/types";
import { FAQ } from "@/lib/faq";
import {
  Bookmark, C, CameraSticker, Checker, ChromeBlob, Clock, Flower, HandArrow, Hourglass, Lock, Moon, PixelHeart, ReelCards, Ribbon, Scribble, Sparkle, Starburst, Waves, Grain,
} from "./graphics/art";
import { MemeCritter } from "./graphics/critters";
import { StickerLink, DemoBadge } from "./ui";
import { SiteFooter, SiteNav } from "./site";
import { StoryViewer } from "./story/viewer";
import { Counter } from "./story/primitives";
import { Parallax, Reveal, TiltCard } from "./motion-kit";
import { InstagramLogo } from "./graphics/instagram-logo";

// ───────────────────────────── Hero ─────────────────────────────

function MiniCard({ bg, fg = C.ink, label, children, className, style, mx, my, depth }: { bg: string; fg?: string; label: string; children: ReactNode; className?: string; style?: React.CSSProperties; mx: MotionValue<number>; my: MotionValue<number>; depth: number }) {
  const x = useTransform(mx, (v) => v * depth);
  const y = useTransform(my, (v) => v * depth);
  return (
    <motion.div className={`@container absolute aspect-[9/16] overflow-hidden rounded-[18px] border-[3px] border-ink shadow-[8px_8px_0_#141019] ${className ?? ""}`} style={{ background: bg, color: fg, x, y, ...style }}>
      <div className="absolute inset-x-3 top-3 flex gap-1" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="h-[3px] flex-1 rounded-full" style={{ background: fg, opacity: i === 0 ? 0.9 : 0.3 }} />
        ))}
      </div>
      <p className="absolute left-[7cqw] top-[9cqw] font-grotesk text-[7.5cqw] font-extrabold uppercase leading-none tracking-wide">{label}</p>
      {children}
      <Grain opacity={0.1} />
    </motion.div>
  );
}

function HeroCollage() {
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 60, damping: 15 });
  const sy = useSpring(my, { stiffness: 60, damping: 15 });
  const ref = useRef<HTMLDivElement>(null);
  const cards = [
    { k: "time", rot: -10, cls: "left-[0%] top-[14%] w-[36%]", depth: 10 },
    { k: "likes", rot: 6, cls: "left-[30%] top-[0%] w-[38%]", depth: 18 },
    { k: "reels", rot: -4, cls: "right-[-2%] top-[10%] w-[36%]", depth: 12 },
    { k: "bestie", rot: 9, cls: "left-[10%] top-[44%] w-[35%]", depth: 24 },
    { k: "meme", rot: -7, cls: "right-[4%] top-[42%] w-[38%]", depth: 30 },
  ];
  const content: Record<string, ReactNode> = {
    time: (
      <>
        <p className="absolute left-[7cqw] top-[24cqw] stat text-[24cqw]">34,675</p>
        <p className="absolute left-[7cqw] top-[46cqw] grotesk text-[15cqw]">minutes</p>
        <Hourglass className="absolute -right-3 bottom-[8%] w-[62%] rotate-12" />
      </>
    ),
    likes: (
      <>
        <p className="absolute left-[7cqw] top-[24cqw] stat text-[25cqw]">18,429</p>
        <p className="absolute left-[7cqw] top-[47cqw] grotesk text-[17cqw]">likes</p>
        <PixelHeart className="absolute bottom-[10%] right-[6%] w-[70%]" />
      </>
    ),
    reels: (
      <>
        <p className="absolute left-[7cqw] top-[24cqw] stat text-[24cqw]">54,750</p>
        <p className="absolute left-[7cqw] top-[47cqw] grotesk text-[11cqw]">videos / year*</p>
        <ReelCards className="absolute bottom-[10%] right-[2%] w-[82%]" />
      </>
    ),
    bestie: (
      <>
        <Starburst className="absolute left-1/2 top-[18%] h-[52%] w-[80%] -translate-x-1/2" points={18} inner={0.8} fill={C.pink} />
        <div className="absolute left-1/2 top-[27%] flex aspect-square w-[52%] -translate-x-1/2 items-center justify-center rounded-full border-[3px] border-ink bg-gradient-to-br from-acid to-tang font-grotesk text-[14cqw] font-extrabold">SR</div>
        <p className="absolute inset-x-0 bottom-[15%] text-center stat text-[22cqw]">24,892</p>
        <p className="absolute inset-x-0 bottom-[8%] text-center font-grotesk text-[8cqw] font-bold">messages</p>
      </>
    ),
    meme: (
      <>
        <Starburst className="absolute left-1/2 top-[14%] h-[52%] w-[92%] -translate-x-1/2" points={18} inner={0.7} fill={C.acid} />
        <MemeCritter id="meme-dealer" className="absolute left-1/2 top-[16%] w-[76%] -translate-x-1/2" />
        <div className="absolute inset-x-[6cqw] bottom-[14%] -rotate-3 rounded-lg border-[3px] border-ink bg-acid px-2 py-[2cqw] text-center poster text-[13cqw]">The Meme Dealer</div>
      </>
    ),
  };
  const bg: Record<string, [string, string]> = { time: [C.acid, "YOUR TIME"], likes: [C.lav, "THE DOUBLE TAP"], reels: [C.tang, "REEL SCROLLING"], bestie: [C.cream, "YOUR BESTIE"], meme: [C.pink, "MEME PERSONALITY"] };
  return (
    <div
      ref={ref}
      className="relative mx-auto aspect-[1/1.2] w-full max-w-[680px]"
      onPointerMove={(e) => {
        const r = ref.current!.getBoundingClientRect();
        mx.set(((e.clientX - r.left) / r.width - 0.5) * 1.2);
        my.set(((e.clientY - r.top) / r.height - 0.5) * 1.2);
      }}
      onPointerLeave={() => {
        mx.set(0);
        my.set(0);
      }}
    >
      <Starburst className="absolute left-[30%] top-[30%] h-[46%] w-[46%] animate-spin-slow" points={22} inner={0.6} fill={C.pink} />
      <Checker className="absolute -bottom-[6%] -right-[8%] h-[38%] w-[38%] rotate-12" cols={6} rows={6} />
      {cards.map((c, i) => (
        <motion.div key={c.k} className={`absolute ${c.cls}`} initial={{ y: 120, opacity: 0, rotate: c.rot * 2 }} animate={{ y: 0, opacity: 1, rotate: c.rot }} transition={{ delay: 0.2 + i * 0.12, type: "spring", stiffness: 90, damping: 14 }} style={{ zIndex: i + 1 }} whileHover={{ scale: 1.05, rotate: 0, zIndex: 20 }}>
          <MiniCard bg={bg[c.k][0]} label={bg[c.k][1]} className="relative inset-0 w-full" mx={sx} my={sy} depth={c.depth}>
            {content[c.k]}
          </MiniCard>
        </motion.div>
      ))}
      <DemoBadge className="absolute -bottom-2 left-2 z-20 rotate-[-4deg]" />
    </div>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden bg-ink pb-20 pt-2 text-white md:pb-28">
      <Parallax speed={0.25} rotate={8} className="pointer-events-none absolute -left-[260px] bottom-[-180px] w-[560px] opacity-90 md:w-[640px]">
        <Ribbon className="w-full" variant={0} />
      </Parallax>
      <Parallax speed={-0.3} rotate={20} className="pointer-events-none absolute -right-24 -top-24 hidden w-[300px] opacity-90 lg:block">
        <Flower className="w-full" />
      </Parallax>
      <Grain />
      <SiteNav />
      <div className="relative mx-auto grid max-w-[1440px] items-center gap-12 px-5 pt-6 md:px-10 lg:grid-cols-[1fr_1.05fr] lg:pt-10">
        <div className="relative z-10">
          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="label-caps mb-5 inline-flex items-center gap-2 rounded-full border-2 border-white/30 px-4 py-1.5 text-xs">
            <span className="h-2 w-2 rounded-full bg-acid" /> The 2026 edition is here
          </motion.p>
          <h1 className="poster text-[clamp(5rem,13.5vw,12.5rem)]" aria-label="Your year. Unfiltered.">
            {["Your", "year."].map((w, i) => (
              <motion.span key={w} className="block" initial={{ y: "100%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.05 + i * 0.1, duration: 0.7, ease: [0.2, 0.9, 0.2, 1] }}>
                {w}
              </motion.span>
            ))}
            <motion.span className="relative block text-acid" initial={{ y: "100%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3, duration: 0.7, ease: [0.2, 0.9, 0.2, 1] }}>
              Unfiltered.
              <Scribble className="absolute -bottom-[0.2em] left-[2%] -z-10 w-[80%]" stroke={C.pink} width={7} />
            </motion.span>
          </h1>
          <p className="mt-8 max-w-xl text-lg leading-relaxed text-white/85 md:text-xl">
            You liked. You scrolled. You sent way too many reels. Now it&apos;s time to see what your year actually looked like.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <StickerLink href="/import" tone="acid" size="lg" arrow shadow={C.pink}>
              Get my Wrapped
            </StickerLink>
            <StickerLink href="/demo" tone="cream" size="lg" shadow={C.violet}>
              Try the demo
            </StickerLink>
          </div>
          <p className="mt-6 flex items-center gap-2 text-sm text-white/70">
            <Lock className="h-5 w-5" fill={C.acid} /> No Instagram password. Your data stays yours.
          </p>
        </div>
        <HeroCollage />
      </div>
    </section>
  );
}

function Marquee({ bg = C.acid, fg = C.ink, items }: { bg?: string; fg?: string; items: string[] }) {
  const row = [...items, ...items];
  return (
    <div className="overflow-hidden border-y-[3px] border-ink py-3" style={{ background: bg, color: fg }} aria-hidden>
      <div className="flex w-max animate-marquee gap-10 whitespace-nowrap">
        {[...row, ...row].map((t, i) => (
          <span key={i} className="poster flex items-center gap-10 text-3xl md:text-4xl">
            {t} <span className="text-2xl">✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}

// ───────────────────────────── Section 2: stats ─────────────────────────────

function InViewCounter({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });
  return <span ref={ref}>{inView ? <Counter value={value} /> : "0"}</span>;
}

function StatsSection() {
  return (
    <section className="relative overflow-hidden bg-cream px-5 py-20 text-ink md:px-10 md:py-28">
      <div className="mx-auto max-w-[1440px]">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h2 className="poster text-[clamp(3.4rem,9vw,8.5rem)]">
            You did <span className="text-pink [-webkit-text-stroke:3px_#141019]">what</span>
            <br />
            this year?!
          </h2>
          <div className="max-w-sm">
            <DemoBadge />
            <p className="mt-3 text-ink/70">Example numbers from our fictional demo account — yours will be calculated from your own export.</p>
          </div>
        </div>

        <div className="mt-14 grid gap-5 md:grid-cols-6 md:grid-rows-[auto_auto]">
          <Reveal className="md:col-span-3 md:row-span-2" delay={0}>
            <TiltCard className="h-full relative overflow-hidden rounded-[26px] border-[3px] border-ink bg-lav p-7 shadow-[8px_8px_0_#141019] md:min-h-[520px]">
              <p className="label-caps">The double tap</p>
              <p className="stat mt-4 text-[clamp(4.5rem,12vw,10rem)]">
                <InViewCounter value={18429} />
              </p>
              <p className="grotesk text-5xl">likes</p>
              <PixelHeart className="absolute -bottom-6 -right-6 w-[58%] max-w-[340px] rotate-[-8deg]" />
            </TiltCard>
          </Reveal>
          <Reveal className="md:col-span-3" delay={0.1}>
            <TiltCard className="h-full relative overflow-hidden rounded-[26px] border-[3px] border-ink bg-pink p-7 shadow-[8px_8px_0_#141019]">
              <p className="label-caps">Messages</p>
              <p className="stat mt-3 text-[clamp(3.5rem,8vw,6.5rem)]">
                <InViewCounter value={24892} />
              </p>
              <p className="font-grotesk text-xl font-bold">Basically a full-time conversation.</p>
              <Sparkle className="absolute right-6 top-6 w-14" />
            </TiltCard>
          </Reveal>
          <Reveal className="md:col-span-1 md:col-start-4" delay={0.2}>
            <TiltCard className="h-full relative overflow-hidden rounded-[26px] border-[3px] border-ink bg-ink p-7 md:p-4 lg:p-7 text-white shadow-[8px_8px_0_#FF56C7]">
              <Moon className="absolute -right-4 -top-4 w-24 md:w-14 lg:w-24" />
              <p className="label-caps relative text-acid md:mt-6 lg:mt-0">Peak hour</p>
              <p className="poster-upright mt-8 text-7xl md:mt-4 md:text-5xl lg:mt-8 lg:text-7xl">2 AM</p>
              <p className="text-sm text-white/70">Sleep was optional.</p>
            </TiltCard>
          </Reveal>
          <Reveal className="md:col-span-2" delay={0.3}>
            <TiltCard className="h-full relative overflow-hidden rounded-[26px] border-[3px] border-ink bg-tang p-7 shadow-[8px_8px_0_#141019]">
              <p className="label-caps">Videos / year*</p>
              <p className="stat mt-3 text-[clamp(3rem,6vw,5rem)]">
                <InViewCounter value={54750} />
              </p>
              <p className="text-sm font-semibold">*Projected from 14 days of viewing history.</p>
              <ReelCards className="absolute -bottom-6 -right-8 w-40" />
            </TiltCard>
          </Reveal>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-6 rounded-[26px] border-[3px] border-ink bg-volt p-7 text-white shadow-[8px_8px_0_#141019]">
          <span className="text-[clamp(4rem,10vw,7rem)] leading-none">😭</span>
          <div>
            <p className="label-caps text-acid">Emoji of the year</p>
            <p className="stat text-[clamp(3rem,7vw,5.5rem)]">
              <InViewCounter value={2391} /> times.
            </p>
          </div>
          <p className="ml-auto max-w-xs font-grotesk text-2xl font-bold">A very expressive year.</p>
        </div>
      </div>
    </section>
  );
}

// ───────────────────────────── Section 3: interactive preview ─────────────────────────────

function demoStory(archive: NormalizedArchive): StoryData {
  const now = Date.now();
  const stats = computeStats(archive, { year: defaultYear(archive, now), now, screenTime: { kind: "daily", minutes: 95 } });
  return {
    stats,
    personality: classify(stats),
    demo: true,
    name: "Ava (demo)",
    year: stats.year ?? 2026,
    prefs: { hideUsernames: false, hideMessages: false, hideScreenTime: false, hideFollowers: false, hidePhotos: false, displayName: "Ava (demo)" },
  };
}

function useDemoStory(): StoryData | null {
  const [story, setStory] = useState<StoryData | null>(null);
  useEffect(() => {
    let alive = true;
    const idle = (cb: () => void) => ("requestIdleCallback" in window ? (window as Window & { requestIdleCallback: (cb: () => void) => number }).requestIdleCallback(cb) : setTimeout(cb, 600));
    idle(() => loadDemoArchive().then((a) => alive && setStory(demoStory(a))).catch(() => {}));
    return () => {
      alive = false;
    };
  }, []);
  return story;
}

function PreviewSection() {
  const data = useDemoStory();
  const slides = useMemo(() => (data ? buildSlides(data).filter((s) => s !== "outro") : []), [data]);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inView = useInView(wrapRef, { margin: "-20%" });
  return (
    <section id="preview" className="relative overflow-hidden bg-violet px-5 py-20 text-white md:px-10 md:py-28">
      <Waves className="pointer-events-none absolute -left-40 bottom-0 h-[320px] w-[900px] opacity-60" />
      <Starburst className="pointer-events-none absolute -right-20 top-10 h-56 w-56 animate-spin-slow" fill={C.acid} points={14} inner={0.5} />
      <div className="relative mx-auto grid max-w-[1440px] items-center gap-14 lg:grid-cols-[1fr_auto]">
        <div>
          <p className="label-caps text-acid">Interactive preview</p>
          <h2 className="poster mt-3 text-[clamp(3.2rem,8vw,7.5rem)]">
            Swipe through
            <br />a real Wrapped.
          </h2>
          <p className="mt-6 max-w-lg text-lg text-white/85">
            These are the same story slides you&apos;ll get — generated live from our fictional demo export by the exact same parser and analytics engine. Tap the sides, swipe, or use the arrows. Hold to pause.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <StickerLink href="/demo" tone="acid" arrow size="lg">
              Explore the full demo
            </StickerLink>
          </div>
        </div>
        <div ref={wrapRef} className="relative mx-auto h-[min(78vh,720px)] w-[min(88vw,405px)]">
          {data ? (
            <StoryViewer slides={slides} data={data} embedded externalPause={!inView} />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-4 rounded-[24px] border-[3px] border-ink bg-ink">
              <Starburst className="h-20 w-20 animate-spin-slow" fill={C.acid} />
              <p className="font-grotesk font-bold">Building the demo Wrapped…</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

// ───────────────────────────── Section 4: meme personality ─────────────────────────────

function MemeSection() {
  const picks: { id: MemeId; desc: string; rot: number }[] = [
    { id: "chill-guy", desc: "Consistent but calm. Never the loudest in the comments.", rot: -4 },
    { id: "meme-dealer", desc: "Sends a reel before saying hello.", rot: 3 },
    { id: "side-eye-cat", desc: "Watches every story. Reacts to none.", rot: -2 },
    { id: "dramatic-cat", desc: "Every minor inconvenience gets a 😭.", rot: 4 },
    { id: "midnight-scroller", desc: "The feed hits different at 2 AM.", rot: -3 },
  ];
  return (
    <section className="relative overflow-hidden bg-acid py-20 text-ink md:py-28">
      <Checker className="pointer-events-none absolute -right-24 -top-24 h-72 w-72" a={C.ink} b={C.pink} cols={6} rows={6} />
      <div className="relative mx-auto max-w-[1440px] px-5 md:px-10">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h2 className="poster text-[clamp(3.6rem,11vw,10rem)]">
            What meme
            <br />
            <span className="text-pink [-webkit-text-stroke:3px_#141019]">are you?</span>
          </h2>
          <p className="max-w-md font-grotesk text-xl font-bold">
            Your Meme Personality is decided by a scoring engine that reads your real activity — DMs, saves, late nights, reels shared. No quizzes. No randomness.
          </p>
        </div>
      </div>
      <div className="no-scrollbar relative mt-14 flex snap-x snap-mandatory gap-6 overflow-x-auto px-5 pb-8 md:px-10">
        {picks.map((p, i) => {
          const m = MEMES[p.id];
          return (
            <motion.article
              key={p.id}
              className="relative flex aspect-[3/4] w-[78vw] max-w-[330px] shrink-0 snap-center flex-col overflow-hidden rounded-[26px] border-[3px] border-ink p-5 shadow-[8px_8px_0_#141019]"
              style={{ background: m.bg, color: m.ink, rotate: p.rot }}
              initial={{ y: 60, opacity: 0 }}
              whileInView={{ y: 0, opacity: 1 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08, type: "spring", stiffness: 120, damping: 14 }}
              whileHover={{ rotate: 0, y: -8 }}
            >
              <Starburst className="absolute left-1/2 top-[8%] h-[58%] w-[90%] -translate-x-1/2" fill={m.accent} points={16} inner={0.72} />
              <MemeCritter id={p.id} className="relative mx-auto mt-2 w-[78%]" />
              <div className="relative mt-auto">
                <div className="mb-2 inline-block -rotate-2 rounded-lg border-[3px] border-ink bg-acid px-3 py-1 poster text-3xl text-ink">{m.title}</div>
                <p className="font-grotesk text-lg font-bold leading-snug">{m.caption}</p>
                <p className="mt-1 text-sm opacity-80">{p.desc}</p>
              </div>
            </motion.article>
          );
        })}
      </div>
      <div className="mx-auto mt-6 max-w-[1440px] px-5 md:px-10">
        <StickerLink href="/demo" tone="ink" arrow>
          Find my meme
        </StickerLink>
      </div>
    </section>
  );
}

// ───────────────────────────── Section 5: friendship ─────────────────────────────

function FriendshipSection() {
  const features = ["Your most-messaged friend", "How many messages you exchanged", "Who sent the most reels", "Your longest conversation streak", "Your favourite shared emoji"];
  return (
    <section className="relative overflow-hidden bg-cream px-5 py-20 text-ink md:px-10 md:py-28">
      <Ribbon className="pointer-events-none absolute -right-40 -top-24 w-[560px] rotate-[160deg]" variant={2} />
      <div className="relative mx-auto grid max-w-[1440px] items-center gap-14 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <p className="label-caps text-violet">Friendship Wrapped</p>
          <h2 className="poster mt-3 text-[clamp(3.4rem,9vw,8rem)]">
            Someone got
            <br />
            <span className="text-tang [-webkit-text-stroke:3px_#141019]">all your reels.</span>
          </h2>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2">
            {features.map((f, i) => (
              <motion.li
                key={f}
                className="flex items-center gap-3 rounded-2xl border-[3px] border-ink bg-white px-4 py-3 font-grotesk text-lg font-bold shadow-[4px_4px_0_#141019]"
                initial={{ opacity: 0, x: -30, rotate: -3 }}
                whileInView={{ opacity: 1, x: 0, rotate: 0 }}
                viewport={{ once: true, margin: "0px 0px -10% 0px" }}
                transition={{ delay: i * 0.08, type: "spring", stiffness: 160, damping: 16 }}
                whileHover={{ x: 6, rotate: -1 }}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-ink font-extrabold" style={{ background: [C.pink, C.acid, C.lav, C.tang, C.pink][i] }}>
                  {i + 1}
                </span>
                {f}
              </motion.li>
            ))}
          </ul>
          <p className="mt-6 max-w-lg text-ink/70">Pick any one-to-one chat. Hide or replace names before sharing. Message text never appears on your cards.</p>
        </div>
        <div className="relative mx-auto w-full max-w-[420px]">
          <motion.div className="relative aspect-[9/16] overflow-hidden rounded-[24px] border-[3px] border-ink bg-pink p-6 shadow-[10px_10px_0_#141019]" initial={{ rotate: 6, y: 40, opacity: 0 }} whileInView={{ rotate: 3, y: 0, opacity: 1 }} viewport={{ once: true }}>
            <p className="label-caps">You &amp; Sam</p>
            <div className="mt-10 flex items-center justify-center">
              <div className="h-28 w-28 rounded-full border-[3px] border-ink bg-gradient-to-br from-acid to-tang" />
              <div className="-ml-8 h-28 w-28 rounded-full border-[3px] border-ink bg-gradient-to-br from-lav to-violet" />
            </div>
            <p className="stat mt-8 text-center text-7xl">14,200</p>
            <p className="text-center font-grotesk text-2xl font-bold">messages exchanged</p>
            <div className="mt-8 grid grid-cols-2 gap-3">
              {[
                ["🔥", "Streak", "61 days"],
                ["😭", "Shared emoji", "×1,204"],
                ["▶", "Reels traded", "2,431"],
                ["⚡", "Busiest day", "Oct 14"],
              ].map(([e, l, v]) => (
                <div key={l} className="rounded-xl border-[3px] border-ink bg-cream p-3">
                  <p className="text-xl">{e}</p>
                  <p className="text-xs font-bold uppercase">{l}</p>
                  <p className="font-grotesk text-xl font-extrabold">{v}</p>
                </div>
              ))}
            </div>
            <DemoBadge className="absolute bottom-4 left-4" />
          </motion.div>
          <HandArrow className="absolute -left-20 top-10 hidden w-24 rotate-[160deg] lg:block" stroke={C.violet} />
        </div>
      </div>
    </section>
  );
}

// ───────────────────────────── Section 6: how it works ─────────────────────────────

function HowSection() {
  const steps = [
    { n: "1", title: "Get your Instagram data", body: "Request a JSON export from Accounts Center. Meta prepares it and lets you know when it's ready.", bg: C.acid, art: (
        <span className="relative inline-block">
          <CameraSticker className="w-28" />
          <span className="absolute -bottom-2 -right-3 flex h-11 w-11 items-center justify-center rounded-full border-[3px] border-ink bg-white">
            <InstagramLogo size={24} variant="gradient" />
          </span>
        </span>
      ) },
    { n: "2", title: "Import it into Scrollback", body: "Drop the ZIP here or pick it from Google Drive. It's unpacked inside your browser — never uploaded.", bg: C.pink, art: <Bookmark className="w-24" /> },
    { n: "3", title: "Discover your Wrapped", body: "Twenty-ish animated slides, a meme personality, friendship stats and a roast if you dare.", bg: C.lav, art: <ChromeBlob className="w-28" /> },
  ];
  return (
    <section id="how" className="relative scroll-mt-8 overflow-hidden bg-ink px-5 py-20 text-white md:px-10 md:py-28">
      <Grain />
      <div className="relative mx-auto max-w-[1440px]">
        <h2 className="poster text-[clamp(3.4rem,9vw,8rem)]">
          How it <span className="text-acid">works</span>
        </h2>
        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {steps.map((s, i) => (
            <motion.div
              key={s.n}
              className="relative flex min-h-[340px] flex-col overflow-hidden rounded-[28px] border-[3px] border-ink p-7 text-ink shadow-[8px_8px_0_#FFF5DE]"
              style={{ background: s.bg, rotate: [-1.5, 1, -0.5][i] }}
              initial={{ y: 60, opacity: 0 }}
              whileInView={{ y: 0, opacity: 1 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.12 }}
            >
              <span className="poster text-[9rem] leading-[0.75] [-webkit-text-stroke:3px_#141019]" style={{ color: "transparent" }}>
                {s.n}
              </span>
              <div className="absolute right-6 top-6">{s.art}</div>
              <h3 className="grotesk mt-auto text-4xl">{s.title}</h3>
              <p className="mt-3 text-lg">{s.body}</p>
            </motion.div>
          ))}
        </div>
        <div className="mt-10">
          <StickerLink href="/import" tone="cream" arrow size="lg">
            Open the import guide
          </StickerLink>
        </div>
      </div>
    </section>
  );
}

// ───────────────────────────── Section 7: privacy ─────────────────────────────

function PrivacySection() {
  const points = [
    "We never ask for your Instagram password.",
    "Your archive is processed locally, inside your browser.",
    "Private messages are never uploaded to Scrollback servers.",
    "You decide what appears on shareable cards.",
    "Clear your imported data at any time — one button.",
  ];
  return (
    <section className="relative overflow-hidden bg-volt px-5 py-20 text-white md:px-10 md:py-28">
      <Checker className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rotate-12" a={C.ink} b={C.volt} cols={6} rows={6} />
      <div className="relative mx-auto grid max-w-[1440px] items-center gap-12 lg:grid-cols-[auto_1fr]">
        <motion.div className="relative mx-auto w-[min(70vw,360px)]" initial={{ rotate: -12, scale: 0.8 }} whileInView={{ rotate: -6, scale: 1 }} viewport={{ once: true }}>
          <Starburst className="absolute inset-[-12%]" fill={C.acid} points={18} inner={0.78} />
          <Lock className="relative w-full drop-shadow-[10px_10px_0_#141019]" fill={C.pink} />
        </motion.div>
        <div>
          <h2 className="poster text-[clamp(3.2rem,8vw,7.5rem)]">
            Your DMs are
            <br />
            <span className="text-acid">none of our business.</span>
          </h2>
          <ul className="mt-8 flex flex-col gap-3">
            {points.map((p) => (
              <li key={p} className="flex items-start gap-3 font-grotesk text-xl font-bold md:text-2xl">
                <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-acid text-base text-ink">✓</span>
                {p}
              </li>
            ))}
          </ul>
          <Link href="/privacy" className="mt-8 inline-block font-grotesk font-bold underline underline-offset-4 hover:text-acid">
            Read the privacy policy →
          </Link>
        </div>
      </div>
    </section>
  );
}

// ───────────────────────────── Section 8: FAQ ─────────────────────────────

export function FaqList({ dark }: { dark?: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      {FAQ.map((f, i) => (
        <details key={f.q} className={`group rounded-2xl border-[3px] border-ink ${dark ? "bg-ink-2 text-white" : "bg-white text-ink"} shadow-[5px_5px_0_#141019] open:shadow-[5px_5px_0_#FF56C7]`}>
          <summary className="flex cursor-pointer list-none items-center gap-4 px-5 py-4 font-grotesk text-lg font-extrabold md:text-xl [&::-webkit-details-marker]:hidden">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-ink text-sm text-ink" style={{ background: [C.acid, C.pink, C.lav, C.tang][i % 4] }}>
              {String(i + 1).padStart(2, "0")}
            </span>
            <span className="flex-1">{f.q}</span>
            <span className="text-2xl transition-transform group-open:rotate-45" aria-hidden>
              +
            </span>
          </summary>
          <p className={`px-5 pb-5 pl-[4.25rem] leading-relaxed ${dark ? "text-white/80" : "text-ink/80"}`}>{f.a}</p>
        </details>
      ))}
    </div>
  );
}

function FaqSection() {
  return (
    <section id="faq" className="relative bg-lav px-5 py-20 text-ink md:px-10 md:py-28">
      <div className="mx-auto grid max-w-[1440px] gap-12 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <h2 className="poster text-[clamp(3.4rem,9vw,8rem)]">
            Questions?
            <br />
            <span className="text-violet">Fair.</span>
          </h2>
          <Clock className="mt-8 w-24" />
        </div>
        <FaqList />
      </div>
    </section>
  );
}

// ───────────────────────────── Section 9: final CTA ─────────────────────────────

function FinalCta() {
  return (
    <section className="relative overflow-hidden bg-acid px-5 py-24 text-ink md:px-10 md:py-36">
      <Ribbon className="pointer-events-none absolute -left-40 -top-20 w-[520px]" variant={1} />
      <Flower className="pointer-events-none absolute -bottom-24 -right-16 w-[340px] animate-spin-slow" colors={[C.pink, C.violet, C.ink]} />
      <Checker className="pointer-events-none absolute bottom-0 left-0 h-40 w-[40%] opacity-90" cols={10} rows={3} />
      <div className="relative mx-auto max-w-[1440px] text-center">
        <h2 className="poster text-[clamp(3.8rem,12vw,12rem)]">
          Ready to expose
          <br />
          your scrolling
          <br />
          <span className="text-pink [-webkit-text-stroke:4px_#141019]">habits?</span>
        </h2>
        <div className="mt-12 flex justify-center">
          <StickerLink href="/import" tone="ink" size="lg" arrow shadow={C.pink} className="!px-10 !text-2xl">
            Unwrap my year
          </StickerLink>
        </div>
      </div>
    </section>
  );
}

export function Landing() {
  return (
    <main id="main">
      <Hero />
      <Marquee items={["Your year. Unfiltered.", "You liked. You laughed. You lurked.", "Let's rewind your digital life.", "Your Instagram era, explained."]} />
      <StatsSection />
      <PreviewSection />
      <MemeSection />
      <Marquee bg={C.ink} fg={C.acid} items={["The year your thumb will never forget", "A whole year of just one more reel", "Your year, beyond the feed"]} />
      <FriendshipSection />
      <HowSection />
      <PrivacySection />
      <FaqSection />
      <FinalCta />
      <SiteFooter />
    </main>
  );
}
