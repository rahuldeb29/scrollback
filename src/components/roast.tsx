"use client";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { generateRoasts, type Roast, type RoastTone } from "@/lib/roast";
import { useStoryData } from "@/lib/use-story";
import { downloadBlob, renderToPngBlob } from "@/lib/export";
import { AppBar } from "./site";
import { C, Grain, Starburst, Burstlines } from "./graphics/art";
import { StickerLink } from "./ui";
import { RoastCard, THEMES } from "./share/cards";

const TONES: { id: RoastTone; label: string; blurb: string; bg: string }[] = [
  { id: "wholesome", label: "Wholesome", blurb: "Gentle teasing. Basically a compliment.", bg: C.lav },
  { id: "funny", label: "Funny", blurb: "The group-chat version.", bg: C.acid },
  { id: "savage", label: "Savage", blurb: "No mercy. Only habits, never you as a person.", bg: C.pink },
];

const CARD_BG = [C.acid, C.pink, C.lav, C.tang, C.cream, C.volt];

export function RoastPage() {
  const data = useStoryData();
  const [tone, setTone] = useState<RoastTone>("funny");
  const [busy, setBusy] = useState<string | null>(null);
  const roasts = useMemo(() => (data ? generateRoasts(data.stats, tone) : []), [data, tone]);
  if (!data) return null;
  const t = TONES.find((x) => x.id === tone)!;

  const download = async (r: Roast, i: number) => {
    setBusy(r.id);
    try {
      const theme = THEMES[[0, 2, 1, 5, 4, 3][i % 6]];
      const blob = await renderToPngBlob(<RoastCard d={data} size={{ w: 1080, h: 1350 }} roast={r} theme={theme} />, 1080, 1350);
      downloadBlob(blob, `scrollback-roast-${r.id}.png`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="min-h-dvh bg-tang text-ink">
      <AppBar title="Roast" />
      <main id="main" className="relative mx-auto max-w-[1300px] overflow-hidden px-4 pb-24 pt-10 md:px-8">
        <Grain />
        <Starburst className="pointer-events-none absolute -right-16 -top-10 h-56 w-56 animate-spin-slow md:h-72 md:w-72" fill={C.pink} points={14} inner={0.55}>
          <span className="poster text-4xl md:text-5xl">🔥</span>
        </Starburst>
        <p className="label-caps">Rule-based. Data-backed. Slightly rude.</p>
        <h1 className="poster mt-2 max-w-4xl text-[clamp(3.2rem,10vw,8rem)]">Roast my Instagram</h1>
        <p className="mt-3 max-w-xl text-lg font-medium">
          Every roast is tied to a real number from your export. If the number isn&apos;t there, neither is the joke. We roast your habits, never your looks or who you are.
        </p>

        <div className="mt-8 flex flex-wrap gap-3" role="radiogroup" aria-label="Roast level">
          {TONES.map((x) => (
            <button
              key={x.id}
              type="button"
              role="radio"
              aria-checked={tone === x.id}
              onClick={() => setTone(x.id)}
              data-testid={`tone-${x.id}`}
              className={`rounded-2xl border-[4px] border-ink px-5 py-3 text-left transition ${tone === x.id ? "-translate-y-1 shadow-[6px_6px_0_#141019]" : "opacity-80 hover:opacity-100"}`}
              style={{ background: tone === x.id ? x.bg : "#fff" }}
            >
              <span className="block font-grotesk text-xl font-extrabold uppercase">{x.label}</span>
              <span className="block text-sm">{x.blurb}</span>
            </button>
          ))}
        </div>

        {roasts.length === 0 ? (
          <div className="mt-10 rounded-[28px] border-[4px] border-ink bg-cream p-8 text-center shadow-[8px_8px_0_#141019]">
            <p className="grotesk text-3xl">Nothing to roast. Suspicious.</p>
            <p className="mt-2">Your export for {data.year} doesn&apos;t have enough activity for us to make fair jokes. Try another year on the stats page.</p>
          </div>
        ) : (
          <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-live="polite">
            <AnimatePresence mode="popLayout">
              {roasts.map((r, i) => (
                <motion.li
                  key={r.id + tone}
                  layout
                  initial={{ opacity: 0, y: 30, rotate: i % 2 ? 2 : -2 }}
                  animate={{ opacity: 1, y: 0, rotate: i % 3 === 0 ? -1 : i % 3 === 1 ? 1 : 0 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ type: "spring", stiffness: 200, damping: 20, delay: i * 0.04 }}
                  className="relative flex flex-col rounded-[28px] border-[4px] border-ink p-6 shadow-[8px_8px_0_#141019]"
                  style={{ background: CARD_BG[i % CARD_BG.length], color: CARD_BG[i % CARD_BG.length] === C.volt ? "#fff" : C.ink }}
                  data-testid="roast-card"
                >
                  <Burstlines className="pointer-events-none absolute -right-2 -top-2 w-16" stroke={C.ink} />
                  <span className="label-caps text-xs opacity-80">{r.label}</span>
                  <span className="poster mt-1 text-6xl">{r.stat}</span>
                  <p className="mt-3 flex-1 font-grotesk text-xl font-bold leading-snug">{r.line}</p>
                  <div className="mt-5 flex gap-2">
                    <Link
                      href={`/share?card=roast&roast=${r.id}&tone=${tone}`}
                      className="rounded-full border-[3px] border-ink bg-ink px-4 py-1.5 font-grotesk text-sm font-extrabold uppercase text-white hover:bg-violet"
                    >
                      Share
                    </Link>
                    <button
                      type="button"
                      onClick={() => download(r, i)}
                      disabled={busy !== null}
                      className="rounded-full border-[3px] border-ink bg-white px-4 py-1.5 font-grotesk text-sm font-extrabold uppercase text-ink hover:bg-cream disabled:opacity-50"
                    >
                      {busy === r.id ? "Rendering…" : "Download"}
                    </button>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}

        <div className="mt-12 flex flex-wrap items-center gap-4">
          <StickerLink href="/share?card=roast" tone="ink" arrow>
            Make a roast card
          </StickerLink>
          <span className="text-sm">
            Current level: <b>{t.label}</b>. All jokes are about how you use the app.
          </span>
        </div>
      </main>
    </div>
  );
}
