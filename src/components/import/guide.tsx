"use client";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ACCOUNTS_CENTER_URL } from "@/lib/site";
import { C, Clock, Starburst } from "../graphics/art";
import { PhoneMock, SCREENS } from "./phone";
import { InstagramLogo } from "../graphics/instagram-logo";

export const STEPS: { title: ReactNode; text: string; detail: string }[] = [
  { title: <>Open Instagram and tap your <b>profile</b>.</>, text: "Open Instagram and tap your profile.", detail: "Tap your profile picture in the bottom-right corner of the Instagram app." },
  { title: <>Tap the menu (☰) and open <b>Accounts Center</b>.</>, text: "Tap the menu and open Accounts Center.", detail: "On your profile, tap the ☰ menu in the top-right. Accounts Center is near the top of Settings and privacy." },
  { title: <>Go to <b>Your information and permissions</b>.</>, text: "Go to Your information and permissions.", detail: "Inside Accounts Center, choose “Your information and permissions”." },
  { title: <>Tap <b>Export your information</b>, then <b>Create export</b>.</>, text: "Select the option to export your information.", detail: "Meta currently calls this “Export your information” (it used to be “Download your information”). Tap it, then “Create export”." },
  { title: <>Choose your <b>Instagram account</b> → <b>Export to device</b>.</>, text: "Choose the Instagram account you want to analyze.", detail: "Tick the Instagram profile you want to analyze, then choose “Export to device” so you get a ZIP you can upload here." },
  { title: <>Choose <b>information</b> and <b>date range</b>.</>, text: "Choose your information categories and the date range.", detail: "Under “Customize information”, keep: Likes, Comments, Messages, Saved, Followers and following, Content (posts, stories, reels), Ads information (for viewing history) and Personal information. Set the date range to January 1, 2026 → today (or all time for older years)." },
  { title: <>Pick format: <b>JSON</b>.</>, text: "Select JSON as your export format.", detail: "JSON is required for Scrollback to analyze your data. HTML exports can't be read. Choose a lower media quality to keep the file small — Scrollback ignores photos and videos anyway." },
  { title: <>Tap <b>Start export</b>, then download it when Meta notifies you.</>, text: "Request your export and download it when Meta notifies you.", detail: "Meta will notify you when your file is ready. Download the ZIP from the same Export your information page, then come back here and upload it." },
];

const KEY = "scrollback:guide";

/** Non-sensitive guide progress (which steps were ticked). */
export function useGuideProgress() {
  const [done, setDone] = useState<boolean[]>(() => Array(8).fill(false));
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        // Browser-only storage: read after mount so server and client HTML match.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (Array.isArray(parsed) && parsed.length === 8) setDone(parsed.map(Boolean));
      }
    } catch {}
  }, []);
  const toggle = (i: number) =>
    setDone((d) => {
      const n = d.map((v, j) => (j === i ? !v : v));
      try {
        localStorage.setItem(KEY, JSON.stringify(n));
      } catch {}
      return n;
    });
  return { done, toggle };
}

export function NumberBurst({ n, size = 52 }: { n: number; size?: number }) {
  return (
    <Starburst className="shrink-0" style={{ width: size, height: size }} points={12} inner={0.72} fill={C.violet}>
      <span className="font-grotesk font-extrabold text-white" style={{ fontSize: size * 0.42 }}>
        {n}
      </span>
    </Starburst>
  );
}

function StepCard({ i, done, onOpen }: { i: number; done: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group relative flex h-full min-w-0 flex-col overflow-hidden rounded-[18px] border-[2.5px] border-lav bg-[#FFEFF6] pt-3 text-left transition hover:-translate-y-1 hover:border-violet hover:shadow-[5px_5px_0_#7800F5] focus-visible:-translate-y-1"
      aria-label={`Step ${i + 1}: ${STEPS[i].text}. Open larger view.`}
    >
      <div className="absolute -left-1 -top-1">
        <NumberBurst n={i + 1} />
      </div>
      {done && <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full border-2 border-ink bg-acid text-xs font-black text-ink">✓</span>}
      <p className="min-h-[3.6em] pl-[54px] pr-3 font-grotesk text-[15px] font-medium leading-[1.15] text-ink [&_b]:font-extrabold">{STEPS[i].title}</p>
      <div className="mt-auto px-4 pt-3">{<PhoneMock app={i < 2 ? "instagram" : "accounts"}>{SCREENS[i]}</PhoneMock>}</div>
    </button>
  );
}

export function GuidedMode({ start, onClose, onUpload, progress }: { start: number; onClose: () => void; onUpload: () => void; progress: ReturnType<typeof useGuideProgress> }) {
  const [i, setI] = useState(start);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const on = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setI((x) => Math.min(7, x + 1));
      if (e.key === "ArrowLeft") setI((x) => Math.max(0, x - 1));
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/70 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={`Guide step ${i + 1} of 8`} onClick={onClose}>
      <motion.div
        className="relative max-h-[94dvh] w-full max-w-3xl overflow-y-auto rounded-t-[28px] border-[3px] border-ink bg-cream p-5 text-ink shadow-[10px_10px_0_#E5FF32] sm:rounded-[28px] sm:p-8"
        initial={{ y: 60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center gap-3">
          <span className="label-caps text-violet">Step {i + 1} of 8</span>
          <div className="flex flex-1 gap-1">
            {STEPS.map((_, j) => (
              <button key={j} onClick={() => setI(j)} aria-label={`Go to step ${j + 1}`} className={`h-2 flex-1 rounded-full ${j === i ? "bg-violet" : progress.done[j] ? "bg-acid ring-1 ring-ink" : "bg-ink/15"}`} />
            ))}
          </div>
          <button ref={closeRef} onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-ink bg-white font-black" aria-label="Close guide">
            ✕
          </button>
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={i} className="grid items-center gap-6 sm:grid-cols-[1fr_300px]" initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -30, opacity: 0 }} transition={{ duration: 0.2 }}>
            <div>
              <NumberBurst n={i + 1} size={72} />
              <h3 className="grotesk mt-3 text-3xl leading-tight [&_b]:text-violet">{STEPS[i].title}</h3>
              <p className="mt-4 text-lg leading-relaxed text-ink/80">{STEPS[i].detail}</p>
              <label className="mt-5 flex cursor-pointer items-center gap-3 font-grotesk font-bold">
                <input type="checkbox" checked={progress.done[i]} onChange={() => progress.toggle(i)} className="h-6 w-6 accent-violet" />
                I&apos;ve done this step
              </label>
            </div>
            <div>
              <PhoneMock large app={i < 2 ? "instagram" : "accounts"}>{SCREENS[i]}</PhoneMock>
              <p className="mt-2 text-center text-xs text-ink/60">Illustrative screen — Instagram&apos;s interface may differ.</p>
            </div>
          </motion.div>
        </AnimatePresence>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button className="btn-sticker !min-h-11 bg-white" onClick={() => setI((x) => Math.max(0, x - 1))} disabled={i === 0}>
            ← Prev
          </button>
          {i < 7 ? (
            <button className="btn-sticker !min-h-11 bg-acid" onClick={() => setI((x) => Math.min(7, x + 1))}>
              Next →
            </button>
          ) : (
            <button className="btn-sticker !min-h-11 bg-pink" style={{ ["--btn-shadow" as string]: C.tang }} onClick={onUpload}>
              I have my ZIP — upload it
            </button>
          )}
          <a href={ACCOUNTS_CENTER_URL} target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex items-center gap-2 font-grotesk font-bold underline underline-offset-4">
            <InstagramLogo size={20} variant="black" decorative />
            Open Accounts Center ↗
          </a>
        </div>
      </motion.div>
    </div>
  );
}

const INCLUDED: { title: string; body: string; bg: string; icon: string }[] = [
  { title: "Likes & comments", body: "Total likes, top creators, most likes in a day, comment count.", bg: C.pink, icon: "♥" },
  { title: "Messages & friendships", body: "Messages sent/received, top people, emoji, words typed, streaks, Friendship Wrapped.", bg: C.lav, icon: "✉" },
  { title: "Reels & viewing", body: "Recorded video views from your recent viewing history, reels shared in DMs, clearly-labelled projections.", bg: C.tang, icon: "▶" },
  { title: "Saved posts", body: "How many posts you saved, from whom, and your collections.", bg: C.acid, icon: "❏" },
  { title: "Followers & following", body: "Followers, following, mutuals and who doesn't follow back — as of your export date.", bg: "#7FE3FF", icon: "◎" },
  { title: "Stories & posts", body: "What you published, your busiest posting month and hour, posting streaks.", bg: C.lav, icon: "✦" },
  { title: "Activity patterns", body: "Active days, streaks, peak hour, late-night share, monthly and hourly charts, heatmap.", bg: C.pink, icon: "☾" },
  { title: "Meme Personality", body: "A deterministic score across your habits picks your internet alter ego — only with enough data.", bg: C.acid, icon: "☺" },
];

export function IncludedGrid() {
  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {INCLUDED.map((t, i) => (
          <motion.div key={t.title} className="relative overflow-hidden rounded-[20px] border-[3px] border-ink p-5 text-ink shadow-[5px_5px_0_#141019]" style={{ background: t.bg, rotate: i % 2 ? 1 : -1 }} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: i * 0.04 }}>
            <span className="flex h-12 w-12 items-center justify-center rounded-full border-[3px] border-ink bg-white text-2xl">{t.icon}</span>
            <h4 className="grotesk mt-4 text-2xl">{t.title}</h4>
            <p className="mt-2 text-[15px] leading-snug">{t.body}</p>
          </motion.div>
        ))}
      </div>
      <p className="mt-6 rounded-2xl border-2 border-dashed border-ink/40 p-4 text-[15px] text-ink/80">
        <b>Heads up:</b> not every export contains every category. It depends on what you selected, your account history and how Instagram packages the file. Anything missing is shown as <i>unavailable</i> — never as zero.
      </p>
    </div>
  );
}

export function WaitBanner() {
  return (
    <div className="mt-6 flex flex-col items-start gap-4 rounded-[26px] bg-violet px-6 py-5 text-white sm:flex-row sm:items-center sm:gap-6">
      <Clock className="h-14 w-14 shrink-0" />
      <h4 className="poster shrink-0 text-3xl sm:text-4xl">How long does it take?</h4>
      <span className="hidden h-12 w-[2px] bg-white/40 sm:block" />
      <p className="text-[15px] leading-snug text-white/90">
        Instagram may take some time to prepare your data — from minutes for small accounts to several days for large ones. You&apos;ll get a notification when it&apos;s ready, and the download link only lasts for a limited time.
      </p>
    </div>
  );
}

export { StepCard };
