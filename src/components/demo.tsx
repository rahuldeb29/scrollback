"use client";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { startDemo, useApp } from "@/lib/store";
import { C, Checker, Grain, Ribbon, Starburst } from "./graphics/art";
import { MemeCritter } from "./graphics/critters";
import { SiteFooter, SiteNav } from "./site";
import { DemoBadge, StickerButton, StickerLink } from "./ui";

export function DemoLauncher() {
  const app = useApp();
  const router = useRouter();
  const hasReal = app.archive && app.archive.source !== "demo";
  const launch = () => {
    startDemo();
    router.push("/processing");
  };
  return (
    <>
      <main id="main" className="relative overflow-hidden bg-pink text-ink">
        <div className="bg-ink">
          <SiteNav />
        </div>
        <Grain />
        <Ribbon className="pointer-events-none absolute -right-40 top-24 w-[560px]" variant={1} />
        <Checker className="pointer-events-none absolute -bottom-16 -left-16 h-64 w-64" cols={6} rows={6} />
        <div className="relative mx-auto grid max-w-[1300px] items-center gap-12 px-5 py-16 md:px-10 md:py-24 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <DemoBadge />
            <h1 className="poster mt-5 text-[clamp(4rem,12vw,10rem)]">
              Meet Ava.
              <br />
              <span className="text-acid [-webkit-text-stroke:3px_#141019]">She&apos;s fictional.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg md:text-xl">
              Ava is a made-up account with a made-up year: 18k likes, a bestie named Sam, far too many reels and a 2 AM habit. Her export is generated in Instagram&apos;s own JSON format and runs through exactly the same parser, analytics and story engine as a real import.
            </p>
            <ul className="mt-6 grid max-w-xl gap-2 font-grotesk font-bold sm:grid-cols-2">
              {["Full animated Wrapped", "Meme Personality", "Friendship Wrapped", "Roast mode", "Detailed stats", "Photo & animation sharing"].map((f) => (
                <li key={f} className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-ink bg-acid text-xs">✓</span>
                  {f}
                </li>
              ))}
            </ul>
            {hasReal && <p className="mt-6 rounded-xl border-[3px] border-ink bg-cream p-3 text-sm font-semibold">Heads up: you have your own data loaded. Starting the demo replaces it in this tab.</p>}
            <div className="mt-8 flex flex-wrap gap-4">
              <StickerButton tone="ink" size="lg" arrow shadow={C.acid} onClick={launch} data-testid="start-demo">
                Start the demo
              </StickerButton>
              <StickerLink href="/import" tone="cream" size="lg">
                Use my own data
              </StickerLink>
            </div>
          </div>
          <motion.div className="relative mx-auto w-[min(80vw,420px)]" initial={{ rotate: -10, scale: 0.8, opacity: 0 }} animate={{ rotate: -4, scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 100 }}>
            <Starburst className="absolute inset-[-10%] animate-spin-slow" fill={C.acid} points={20} inner={0.72} />
            <MemeCritter id="yapping-cat" className="relative w-full" />
          </motion.div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
