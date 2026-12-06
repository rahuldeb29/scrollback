"use client";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { scoreDimensions, MEMES, type Dimension } from "@/lib/personality";
import { useStats } from "@/lib/store";
import { useStoryData } from "@/lib/use-story";
import { downloadBlob, renderToPngBlob } from "@/lib/export";
import { AppBar } from "./site";
import { C, Checker, Grain, Sparkle, Starburst } from "./graphics/art";
import { ArchetypeCritter, MemeCritter } from "./graphics/critters";
import { ScaledFrame } from "./story/primitives";
import { Slide } from "./story/slides";
import { StickerButton, StickerLink } from "./ui";

const DIM_LABEL: Record<Dimension, string> = {
  yapper: "Messaging volume",
  night: "Late-night activity",
  collector: "Saving posts",
  dealer: "Sharing reels",
  observer: "Watching vs. posting",
  dramatic: "Emoji intensity",
  main: "Posting & stories",
  commenter: "Commenting",
  bestie: "One-chat focus",
  reactor: "Reacting to messages",
  butterfly: "Many active chats",
  liker: "Liking",
  chill: "Low-key use",
};

export function MemePersonality() {
  const data = useStoryData();
  const stats = useStats();
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const dims = useMemo(() => (stats ? scoreDimensions(stats) : []), [stats]);
  if (!data || !stats) return null;
  const p = data.personality;
  const meme = p?.meme;

  if (!meme) {
    return (
      <div className="min-h-dvh bg-lav text-ink">
        <AppBar title="Meme" />
        <main id="main" className="mx-auto max-w-3xl px-6 py-20 text-center">
          <Starburst className="mx-auto h-28 w-28" fill={C.acid} points={14} inner={0.6} />
          <h1 className="poster mt-6 text-[clamp(3rem,8vw,6rem)]">Not enough to go on</h1>
          <p className="mt-4 text-lg">{p?.reason ?? "Your export doesn't have enough activity in this period to pick a personality fairly."}</p>
          <p className="mt-2 text-sm text-ink/70">We&apos;d rather say nothing than make something up. Try a different year, or include more data categories in your export.</p>
          <StickerLink href="/dashboard" tone="ink" className="mt-8" arrow>
            See what we did find
          </StickerLink>
        </main>
      </div>
    );
  }

  const prof = meme.profile;
  const arch = p?.archetype;
  const top = dims.slice(0, 6);
  const max = Math.max(0.01, ...top.map((d) => d.score));

  const download = async () => {
    setBusy(true);
    try {
      const blob = await renderToPngBlob(<Slide id="meme" d={data} />, 1080, 1920);
      downloadBlob(blob, `scrollback-${data.year}-meme.png`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh text-ink" style={{ background: revealed ? prof.bg : C.ink }}>
      <AppBar title="Meme" />
      <main id="main" className="relative overflow-hidden">
        <Grain />
        <AnimatePresence mode="wait">
          {!revealed ? (
            <motion.section
              key="tease"
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative mx-auto flex min-h-[calc(100dvh-72px)] max-w-5xl flex-col items-center justify-center px-6 py-16 text-center text-white"
            >
              <Checker className="pointer-events-none absolute -left-32 -top-6 h-40 w-40 -rotate-12 opacity-60 sm:-left-24 sm:top-10 sm:h-64 sm:w-64 sm:opacity-80" a={C.pink} b={C.ink} cols={6} rows={6} />
              <Sparkle className="pointer-events-none absolute right-4 top-6 w-10 sm:right-10 sm:top-24 sm:w-16" fill={C.acid} />
              <p className="label-caps text-acid">Scrollback personality lab</p>
              <h1 className="poster mt-4 text-[clamp(3.4rem,11vw,9rem)]">What meme are you?</h1>
              <p className="mt-4 max-w-lg text-lg text-white/80">13 behaviour scores, one verdict. It&apos;s all based on your export, and every pick comes with its evidence.</p>
              <div className="mt-10 flex" aria-hidden>
                {(["side-eye-cat", "the-collector", "meme-dealer"] as const).map((id, i) => (
                  <motion.div
                    key={id}
                    className="-mx-4 w-36 rounded-3xl border-[4px] border-ink p-3 shadow-[6px_6px_0_#141019] md:w-44"
                    style={{ background: MEMES[id].bg, rotate: (i - 1) * 8 }}
                    animate={{ y: [0, -14, 0] }}
                    transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.3 }}
                  >
                    <div className="blur-[6px]">
                      <MemeCritter id={id} className="w-full" />
                    </div>
                    <div className="mt-2 rounded-lg bg-ink py-1 font-grotesk text-sm font-extrabold text-white">???</div>
                  </motion.div>
                ))}
              </div>
              <StickerButton tone="acid" size="lg" className="mt-12" onClick={() => setRevealed(true)} arrow data-testid="reveal-meme">
                Reveal my meme
              </StickerButton>
            </motion.section>
          ) : (
            <motion.section key="result" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="relative mx-auto grid max-w-[1200px] gap-10 px-4 py-10 md:px-8 lg:grid-cols-[420px_1fr]">
              <div className="mx-auto w-full max-w-[420px]">
                <div className={`overflow-hidden rounded-[24px] border-[4px] ${prof.bg === C.ink ? "border-white/40 shadow-[10px_10px_0_#7800F5]" : "border-ink shadow-[10px_10px_0_#141019]"}`} style={{ aspectRatio: "9/16" }}>
                  <ScaledFrame className="h-full w-full">
                    <Slide id="meme" d={data} />
                  </ScaledFrame>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <StickerLink href="/share?card=meme" tone="pink">
                    Share
                  </StickerLink>
                  <StickerButton tone="white" onClick={download} disabled={busy}>
                    {busy ? "Rendering…" : "Download"}
                  </StickerButton>
                </div>
              </div>

              <div style={{ color: prof.ink }}>
                <p className="label-caps">Your meme personality</p>
                <h1 className="poster mt-1 text-[clamp(3.4rem,8vw,7rem)]" data-testid="meme-title">
                  {prof.title}
                </h1>
                <p className="mt-2 font-grotesk text-2xl font-bold">{prof.caption}</p>

                <div className="mt-8 rounded-[24px] border-[4px] border-ink bg-cream p-5 text-ink shadow-[6px_6px_0_#141019]">
                  <h2 className="grotesk text-2xl">Why this one?</h2>
                  <p className="mt-1">{meme.dimension.why}</p>
                  <ul className="mt-3 grid gap-2 sm:grid-cols-3">
                    {meme.dimension.evidence.map((e) => (
                      <li key={e.label} className="rounded-2xl border-[3px] border-ink bg-white p-3">
                        <div className="text-xs font-bold uppercase text-ink/60">{e.label}</div>
                        <div className="font-grotesk text-2xl font-extrabold">{e.value}</div>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 grid gap-4 md:grid-cols-2">
                  {meme.secondary && (
                    <div className="rounded-[24px] border-[4px] border-ink p-5 text-ink shadow-[6px_6px_0_#141019]" style={{ background: meme.secondary.bg, color: meme.secondary.ink }}>
                      <p className="label-caps text-sm">Close runner-up</p>
                      <div className="mt-2 flex items-center gap-3">
                        <MemeCritter id={meme.secondary.id} className="w-20" />
                        <div>
                          <div className="grotesk text-2xl">{meme.secondary.title}</div>
                          <div className="text-sm">{meme.secondary.caption}</div>
                        </div>
                      </div>
                    </div>
                  )}
                  {arch && (
                    <div className="rounded-[24px] border-[4px] border-ink p-5 shadow-[6px_6px_0_#141019]" style={{ background: arch.profile.bg, color: arch.profile.bg === C.ink || arch.profile.bg === C.volt || arch.profile.bg === C.violet ? "#fff" : C.ink }}>
                      <p className="label-caps text-sm">General personality</p>
                      <div className="mt-2 flex items-center gap-3">
                        <ArchetypeCritter id={arch.profile.id} className="w-20" />
                        <div>
                          <div className="grotesk text-2xl">{arch.profile.title}</div>
                          <ul className="text-sm">
                            {arch.profile.bullets.map((b) => (
                              <li key={b}>• {b}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                      <Link href="/share?card=archetype" className="mt-3 inline-block text-sm font-bold underline underline-offset-4">
                        Share this card →
                      </Link>
                    </div>
                  )}
                </div>

                <div className="mt-6 rounded-[24px] border-[4px] border-ink bg-ink p-5 text-white shadow-[6px_6px_0_rgba(20,16,25,.4)]">
                  <h2 className="grotesk text-2xl">Your behaviour scores</h2>
                  <p className="text-sm text-white/70">Each score is 0–100, calculated from your stats. Scores without enough data are left out.</p>
                  <ul className="mt-4 flex flex-col gap-3">
                    {top.map((d) => (
                      <li key={d.id}>
                        <div className="flex justify-between text-sm font-bold">
                          <span>{DIM_LABEL[d.id]}</span>
                          <span>{Math.round(d.score * 100)}</span>
                        </div>
                        <div className="mt-1 h-3 overflow-hidden rounded-full bg-white/15">
                          <div className="h-full rounded-full" style={{ width: `${(d.score / max) * 100}%`, background: d.id === meme.dimension.id ? C.acid : C.lav }} />
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
                <p className="mt-4 text-sm opacity-80">For fun, not a diagnosis. Rule-based and deterministic: the same export always gets the same result.</p>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
