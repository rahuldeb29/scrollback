"use client";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { ACCOUNTS_CENTER_URL } from "@/lib/site";
import { InstagramLogo } from "../graphics/instagram-logo";
import { useApp } from "@/lib/store";
import { getDriveConfig } from "@/lib/drive";
import { ArrowRight, C, Checker, DriveIcon, Grain, HandArrow, Lock, Ribbon, Scribble, Starburst, ZipIcon, Burstlines } from "../graphics/art";
import { Wordmark } from "../ui";
import { GuidedMode, IncludedGrid, StepCard, WaitBanner, useGuideProgress } from "./guide";
import { DriveDialog, UploadDialog } from "./dialogs";

export function ImportProgress({ active }: { active: 1 | 2 | 3 }) {
  const steps = ["Import data", "Process", "Your Wrapped"];
  return (
    <ol className="flex items-center gap-2 sm:gap-4" aria-label="Progress">
      {steps.map((s, i) => {
        const n = i + 1;
        const on = n === active;
        const done = n < active;
        return (
          <li key={s} className="flex items-center gap-2 sm:gap-4" aria-current={on ? "step" : undefined}>
            {on ? (
              <Starburst className="h-11 w-11" points={10} inner={0.7} fill={C.acid}>
                <span className="font-grotesk text-lg font-extrabold text-ink">{n}</span>
              </Starburst>
            ) : (
              <span className={`flex h-9 w-9 items-center justify-center rounded-full border-[2.5px] font-grotesk font-extrabold ${done ? "border-acid bg-acid text-ink" : "border-lav text-lav"}`}>{done ? "✓" : n}</span>
            )}
            <span className={`hidden font-grotesk text-sm font-extrabold uppercase tracking-wide md:inline ${on ? "text-acid" : "text-lav"}`}>{s}</span>
            {i < 2 && <span className="hidden h-[2px] w-6 bg-white/40 sm:block lg:w-10" />}
          </li>
        );
      })}
    </ol>
  );
}

export function FlowHeader({ active }: { active: 1 | 2 | 3 }) {
  return (
    <header className="relative z-30 mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4 px-5 py-4 md:px-10 lg:py-6">
      <Wordmark />
      <div className="order-3 w-full sm:order-none sm:w-auto">
        <ImportProgress active={active} />
      </div>
      <Link href="/" className="inline-flex items-center gap-2 rounded-xl border-2 border-white/80 px-4 py-2 font-grotesk text-sm font-bold uppercase text-white transition hover:bg-white hover:text-ink">
        <ArrowRight className="h-4 w-4 rotate-180" /> Back to home
      </Link>
    </header>
  );
}

function ImportOption({ tone, icon, title, desc, badge, onClick, testId }: { tone: "cream" | "pink"; icon: ReactNode; title: ReactNode; desc: string; badge?: string; onClick: () => void; testId: string }) {
  const bg = tone === "cream" ? C.cream : C.pink;
  const shadow = tone === "cream" ? C.acid : C.tang;
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={testId}
      className="group relative flex w-full items-center gap-4 rounded-[24px] border-[3px] border-ink px-5 py-5 text-left text-ink transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-1 active:translate-x-1 active:translate-y-1 sm:gap-5 sm:px-6"
      style={{ background: bg, boxShadow: `8px 8px 0 ${shadow}` }}
    >
      <span className="shrink-0">{icon}</span>
      <span className="h-16 w-[2px] shrink-0 bg-ink/30" />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="poster-upright text-[clamp(1.5rem,2.3vw,2.1rem)] leading-[0.95]">{title}</span>
          {badge && <span className="rounded-full border-2 border-ink bg-acid px-2 py-0.5 font-grotesk text-[11px] font-extrabold uppercase italic">{badge}</span>}
        </span>
        <span className="mt-1.5 block text-[15px] leading-snug">{desc}</span>
      </span>
      <ArrowRight className="h-7 w-7 shrink-0 transition-transform group-hover:translate-x-1" />
    </button>
  );
}

function PrivacyNote({ className }: { className?: string }) {
  return (
    <div className={`flex items-start gap-4 ${className ?? ""}`}>
      <Lock className="h-12 w-10 shrink-0" fill="#fff" />
      <div>
        <p className="poster text-2xl text-white">Your data stays private.</p>
        <p className="mt-1 text-[15px] leading-snug text-white/80">Everything is processed in your browser. We never store your messages or personal data on our servers.</p>
      </div>
    </div>
  );
}

export function ImportPage() {
  const app = useApp();
  const [tab, setTab] = useState<"how" | "included">("how");
  const [upload, setUpload] = useState(false);
  const [drive, setDrive] = useState(false);
  const [guide, setGuide] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const progress = useGuideProgress();
  const driveReady = !!getDriveConfig();

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    /* eslint-disable react-hooks/set-state-in-effect -- one-time read of the URL after hydration */
    if (q.get("need") === "data") setNotice("That page needs your Instagram data first. Import your export below — or try the demo.");
    if (q.get("open") === "upload") setUpload(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  return (
    <main id="main" className="relative min-h-dvh overflow-hidden bg-ink text-white">
      <Grain opacity={0.14} />
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <Ribbon className="absolute -left-[220px] top-[120px] w-[460px] opacity-70" variant={2} />
        <Checker className="absolute -bottom-[60px] left-[30%] h-[200px] w-[260px] rotate-[-12deg] opacity-90" a={C.ink} b={C.acid} cols={6} rows={5} warp={0.35} />
        <Ribbon className="absolute -bottom-[220px] -left-[160px] w-[520px] rotate-[20deg]" variant={0} />
        <Starburst className="absolute -right-10 top-[42%] h-40 w-40 opacity-90" fill={C.tang} points={14} inner={0.55} />
      </div>

      <FlowHeader active={1} />

      {notice && (
        <div className="relative z-20 mx-auto mb-2 max-w-[1600px] px-5 md:px-10" role="status">
          <div className="flex items-center gap-3 rounded-2xl border-[3px] border-ink bg-acid px-4 py-3 text-ink">
            <span className="text-xl">👋</span>
            <p className="flex-1 font-grotesk font-bold">{notice}</p>
            <Link href="/demo" className="font-bold underline">
              Try the demo
            </Link>
          </div>
        </div>
      )}
      {app.archive && (
        <div className="relative z-20 mx-auto mb-2 max-w-[1600px] px-5 md:px-10">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-white/30 px-4 py-3">
            <p className="flex-1 text-sm">You already have {app.archive.source === "demo" ? "the demo" : "an import"} loaded. Importing a new file replaces it.</p>
            <Link href="/wrapped" className="font-grotesk font-bold text-acid underline">
              Open my Wrapped →
            </Link>
          </div>
        </div>
      )}

      <div className="relative z-10 mx-auto grid max-w-[1600px] grid-cols-[minmax(0,1fr)] gap-10 px-5 pb-16 md:px-10 lg:grid-cols-[minmax(0,35fr)_minmax(0,65fr)] lg:gap-12">
        {/* ── Left column ── */}
        <section className="flex flex-col" aria-labelledby="import-title">
          <div className="relative">
            <h1 id="import-title" className="poster relative z-10 -rotate-[4deg] text-[clamp(4rem,14vw,7rem)] leading-[0.82] lg:text-[clamp(3.6rem,6.3vw,7.6rem)]">
              <span className="block text-white">Let&apos;s get</span>
              <span className="block text-white">your</span>
              <span className="block text-acid">Instagram</span>
              <span className="relative block text-acid">
                data.
                <Scribble className="absolute -bottom-[0.05em] left-[1.9em] w-[1.6em] rotate-[-8deg]" stroke={C.pink} width={7} />
              </span>
            </h1>
            <motion.div className="absolute right-[2%] top-[14%] z-20 w-[clamp(100px,22vw,170px)] lg:right-[-3%] lg:top-[10%] lg:w-[clamp(100px,10vw,165px)]" initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 8 }} transition={{ type: "spring", stiffness: 150, damping: 12, delay: 0.3 }}>
              <Starburst className="aspect-square w-full" points={16} inner={0.72} fill={C.pink}>
                <span className="flex aspect-square w-[52%] items-center justify-center rounded-full border-[3px] border-ink bg-white shadow-[4px_4px_0_#141019]">
                  <InstagramLogo size={48} variant="gradient" className="!h-[58%] !w-[58%]" />
                </span>
              </Starburst>
              <Burstlines className="absolute -right-6 -top-6 w-12" />
            </motion.div>
          </div>
          <p className="mt-8 max-w-md -rotate-[2deg] font-grotesk text-xl font-semibold leading-snug md:text-2xl">We&apos;ll analyze your Instagram activity to create your personalized Wrapped.</p>

          <div className="mt-9 flex flex-col gap-6">
            <ImportOption
              tone="cream"
              testId="import-drive"
              icon={<DriveIcon className="w-14 sm:w-16" />}
              title={
                <>
                  Import from
                  <br />
                  Google Drive
                </>
              }
              desc={driveReady ? "Connect your Google Drive and select your Instagram data export." : "Connect your Google Drive and select your Instagram data export. (Not configured on this site yet.)"}
              onClick={() => setDrive(true)}
            />
            <ImportOption
              tone="pink"
              testId="import-zip"
              badge="Most direct"
              icon={<ZipIcon className="w-12 sm:w-14" />}
              title="Upload Instagram ZIP"
              desc="Already have your data? Upload the ZIP file here and we'll do the rest."
              onClick={() => setUpload(true)}
            />
          </div>

          <PrivacyNote className="mt-10 hidden lg:flex" />
        </section>

        {/* ── Right column: guide panel ── */}
        <section className="relative" aria-label="How to get your Instagram data">
          <div className="relative z-10 flex flex-wrap gap-3 pl-2 sm:pl-6" role="tablist" aria-label="Guide">
            {(
              [
                ["how", "How to get your data"],
                ["included", "What's included?"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                role="tab"
                id={`tab-${k}`}
                aria-selected={tab === k}
                aria-controls={`panel-${k}`}
                onClick={() => setTab(k)}
                className={`poster -rotate-1 rounded-t-[16px] rounded-b-[6px] px-5 py-3 text-xl transition sm:text-2xl ${tab === k ? "translate-y-[6px] border-[3px] border-ink bg-acid text-ink" : "border-2 border-cream/70 bg-ink text-white hover:bg-ink-2"}`}
              >
                {label}
              </button>
            ))}
          </div>

          <div
            className="relative -mt-1 bg-cream px-5 pb-6 pt-8 text-ink sm:px-8 lg:px-10"
            style={{ clipPath: "polygon(0 1.2%, 7% 0, 52% 0.6%, 100% 0, 99.2% 46%, 100% 100%, 46% 99.3%, 2% 100%, 0.6% 58%)", borderRadius: 6 }}
          >
            <Burstlines className="absolute right-5 top-4 w-12" stroke={C.pink} />
            <AnimatePresence mode="wait">
              {tab === "how" ? (
                <motion.div key="how" id="panel-how" role="tabpanel" aria-labelledby="tab-how" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.25 }}>
                  <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:gap-8">
                    <h2 className="poster relative shrink-0 -rotate-[2deg] text-[clamp(2.4rem,4.4vw,4rem)] leading-[0.86]">
                      <span className="relative inline-block">
                        <span className="absolute inset-x-[-4%] bottom-[8%] top-[38%] -z-0 -rotate-1 rounded-sm bg-pink/70" aria-hidden />
                        <span className="relative">Step-by-step:</span>
                      </span>
                      <br />
                      Download your
                      <br />
                      Instagram data
                    </h2>
                    <span className="hidden h-24 w-[2px] shrink-0 bg-ink/60 xl:block" />
                    <div>
                      <p className="max-w-md text-[17px] italic leading-snug">Follow these steps to request your Instagram data from Meta. It&apos;s official, free and gives you a full copy of your activity.</p>
                      <a href={ACCOUNTS_CENTER_URL} target="_blank" rel="noopener noreferrer" className="btn-sticker mt-4 !min-h-11 bg-ink !text-sm text-white" style={{ ["--btn-shadow" as string]: C.pink }}>
                        <InstagramLogo size={20} variant="white" decorative />
                        Open Accounts Center ↗
                      </a>
                    </div>
                  </div>

                  {/* Desktop/tablet grid */}
                  <div className="mt-8 hidden grid-cols-2 gap-x-4 gap-y-6 sm:grid xl:grid-cols-4">
                    {Array.from({ length: 8 }, (_, i) => (
                      <StepCard key={i} i={i} done={progress.done[i]} onOpen={() => setGuide(i)} />
                    ))}
                  </div>
                  {/* Mobile swipe cards */}
                  <div className="no-scrollbar -mx-5 mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-3 sm:hidden" aria-label="Guide steps, swipe to see more">
                    {Array.from({ length: 8 }, (_, i) => (
                      <div key={i} className="w-[78%] shrink-0 snap-center">
                        <StepCard i={i} done={progress.done[i]} onOpen={() => setGuide(i)} />
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                    <button onClick={() => setGuide(0)} className="font-grotesk font-extrabold text-violet underline underline-offset-4">
                      Start guided mode →
                    </button>
                    <span className="text-ink/60">
                      {progress.done.filter(Boolean).length}/8 steps ticked · Screens are illustrative; Instagram&apos;s interface may differ.
                    </span>
                  </div>
                  <WaitBanner />
                </motion.div>
              ) : (
                <motion.div key="included" id="panel-included" role="tabpanel" aria-labelledby="tab-included" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.25 }}>
                  <h2 className="poster mb-6 text-[clamp(2.4rem,4.4vw,4rem)] leading-[0.86]">What Scrollback can calculate</h2>
                  <IncludedGrid />
                  <WaitBanner />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <HandArrow className="pointer-events-none absolute -bottom-12 -left-16 hidden w-24 rotate-[200deg] lg:block" stroke={C.acid} />
        </section>

        <PrivacyNote className="lg:hidden" />
      </div>

      {upload && (
        <UploadDialog
          onClose={() => setUpload(false)}
          onShowJsonStep={() => {
            setUpload(false);
            setTab("how");
            setGuide(6);
          }}
        />
      )}
      {drive && (
        <DriveDialog
          onClose={() => setDrive(false)}
          onFallback={() => {
            setDrive(false);
            setUpload(true);
          }}
        />
      )}
      {guide !== null && (
        <GuidedMode
          start={guide}
          progress={progress}
          onClose={() => setGuide(null)}
          onUpload={() => {
            setGuide(null);
            setUpload(true);
          }}
        />
      )}
    </main>
  );
}
