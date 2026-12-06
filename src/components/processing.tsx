"use client";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { StageId } from "@/lib/parser/pipeline";
import { cancelProcessing, dismissError, ownerName, setOwner, setScreenTime, setYear, useApp, useYears, setPersist } from "@/lib/store";
import { C, Checker, Flower, Grain, Ribbon, Sparkle, Starburst, Waves } from "./graphics/art";
import { FlowHeader } from "./import/import-page";
import { StickerButton, StickerLink } from "./ui";
import { StageArt } from "./processing-art";
import { checkLookupAvailable, setLookupEnabled, useAvatarSettings } from "@/lib/avatars/service";

const STAGES: { id: StageId; copy: string; bg: string; fg: string }[] = [
  { id: "unpack", copy: "Unpacking your digital life…", bg: C.violet, fg: "#fff" },
  { id: "likes", copy: "Counting all those double taps…", bg: C.pink, fg: C.ink },
  { id: "night", copy: "Investigating your late-night activity…", bg: C.ink, fg: "#fff" },
  { id: "timestamps", copy: "Reading your activity timestamps…", bg: C.lav, fg: C.ink },
  { id: "social", copy: "Sizing up your social circle…", bg: C.tang, fg: C.ink },
  { id: "bestie", copy: "Finding your Instagram bestie…", bg: C.cream, fg: C.ink },
  { id: "reels", copy: "Counting identifiable reels…", bg: C.tang, fg: C.ink },
  { id: "meme", copy: "Discovering your meme personality…", bg: C.acid, fg: C.ink },
  { id: "faces", copy: "Finding the faces behind your feed…", bg: C.pink, fg: C.ink },
  { id: "ready", copy: "Getting your Wrapped ready…", bg: C.acid, fg: C.ink },
];

const ERROR_HELP: Record<string, { title: string; body: string; guide?: boolean }> = {
  HTML_EXPORT: { title: "That's an HTML export.", body: "Scrollback can only read the JSON format. Request a new export and choose JSON in the Format step.", guide: true },
  NOT_ZIP: { title: "That's not an Instagram ZIP.", body: "Upload the ZIP file Instagram gave you (or the JSON files inside it)." },
  CORRUPT: { title: "This archive looks damaged.", body: "The ZIP may be incomplete — try downloading it from Instagram again." },
  NO_JSON: { title: "No JSON files inside.", body: "This ZIP doesn't contain any JSON data. Make sure you chose JSON as the export format.", guide: true },
  UNRECOGNIZED: { title: "We couldn't find Instagram data.", body: "None of the files matched an Instagram export. Is this the right ZIP?" },
  TOO_LARGE: { title: "That's a lot of data.", body: "This archive is too large for your browser to process. Request a smaller date range or lower media quality." },
  ZIP_BOMB: { title: "This archive was blocked.", body: "It expands to far more data than an Instagram export should, so we stopped for safety." },
  WORKER: { title: "Your browser ran out of steam.", body: "Processing crashed — usually from running out of memory. Try a desktop browser or a smaller export." },
  UNKNOWN: { title: "Something went wrong.", body: "We couldn't read this archive. Try again, or try a fresh export." },
};

export function Processing() {
  const app = useApp();
  const router = useRouter();
  const years = useYears();
  const [leaving, setLeaving] = useState(false);
  const [minutes, setMinutes] = useState("");

  useEffect(() => {
    if (app.hydrated && app.phase === "idle" && !app.archive) router.replace("/import");
  }, [app.hydrated, app.phase, app.archive, router]);

  const stageIdx = Math.max(0, STAGES.findIndex((s) => s.id === (app.progress?.stage ?? "unpack")));
  const stage = STAGES[stageIdx];
  const pct = app.progress?.progress != null ? Math.round(app.progress.progress * 100) : null;
  const ambiguous = app.archive?.owner.ambiguous && !app.ownerOverride;

  if (app.phase === "error" && app.error) {
    const help = ERROR_HELP[app.error.code] ?? ERROR_HELP.UNKNOWN;
    return (
      <Frame bg={C.ink} fg="#fff">
        <div className="mx-auto max-w-2xl text-center" role="alert">
          <Starburst className="mx-auto h-28 w-28" fill={C.pink} points={12} inner={0.6}>
            <span className="text-5xl">!</span>
          </Starburst>
          <h1 className="poster mt-6 text-[clamp(3rem,9vw,6rem)]">{help.title}</h1>
          <p className="mt-4 text-lg text-white/85">{help.body}</p>
          <p className="mt-2 text-sm text-white/50">Details: {app.error.message}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <StickerButton
              tone="acid"
              onClick={() => {
                dismissError();
                router.push("/import?open=upload");
              }}
            >
              Try another file
            </StickerButton>
            {help.guide && (
              <StickerButton
                tone="pink"
                onClick={() => {
                  dismissError();
                  router.push("/import");
                }}
              >
                Show me the export guide
              </StickerButton>
            )}
            <StickerLink href="/demo" tone="cream">
              Try the demo instead
            </StickerLink>
          </div>
        </div>
      </Frame>
    );
  }

  if (app.phase === "ready" && app.archive) {
    const s = app.archive;
    const recognized = s.files.filter((f) => f.kind !== "unknown").length;
    return (
      <Frame bg={C.acid} fg={C.ink} active={3}>
        <AnimatePresence>
          {leaving && (
            <motion.div className="fixed inset-0 z-[80] bg-ink" initial={{ clipPath: "circle(0% at 50% 60%)" }} animate={{ clipPath: "circle(150% at 50% 60%)" }} transition={{ duration: 0.7, ease: [0.7, 0, 0.3, 1] }}>
              <div className="flex h-full items-center justify-center">
                <motion.p className="poster text-[clamp(4rem,14vw,12rem)] text-acid" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.35 }}>
                  Here we go.
                </motion.p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="relative z-10 mx-auto grid max-w-5xl gap-10 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <motion.h1 className="poster text-[clamp(4rem,11vw,9rem)]" initial={{ scale: 0.8, rotate: -6, opacity: 0 }} animate={{ scale: 1, rotate: -3, opacity: 1 }} transition={{ type: "spring", stiffness: 120 }}>
              Your Wrapped
              <br />
              is ready.
            </motion.h1>
            <p className="mt-5 text-lg">
              Read {s.files.length.toLocaleString()} files · recognised {recognized} Instagram data files
              {s.source === "demo" ? " · demo data" : ""}.
            </p>
            {s.warnings.length > 0 && <p className="mt-2 text-sm text-ink/70">{s.warnings.length} note(s): {s.warnings.slice(0, 2).join(" ")}</p>}
            <div className="mt-8">
              <StickerButton
                tone="ink"
                size="lg"
                arrow
                shadow={C.pink}
                disabled={!!ambiguous}
                data-testid="unwrap"
                onClick={() => {
                  setLeaving(true);
                  setTimeout(() => router.push("/wrapped"), 900);
                }}
              >
                Unwrap my year
              </StickerButton>
              {ambiguous && <p className="mt-3 text-sm font-bold">Tell us which name is you first →</p>}
            </div>
          </div>

          <div className="flex flex-col gap-5">
            {s.owner.candidates.length > 0 && (ambiguous || app.ownerOverride) && (
              <fieldset className="rounded-[22px] border-[3px] border-ink bg-cream p-5 shadow-[6px_6px_0_#141019]">
                <legend className="sr-only">Which participant is you?</legend>
                <p className="grotesk text-2xl">Which one is you?</p>
                <p className="mt-1 text-sm text-ink/70">Instagram&apos;s message files don&apos;t say who the account owner is, and we couldn&apos;t tell for sure.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {s.owner.candidates.map((c) => (
                    <button key={c} onClick={() => setOwner(c)} className={`rounded-full border-[3px] border-ink px-4 py-2 font-grotesk font-bold ${ownerName(app) === c ? "bg-pink" : "bg-white hover:bg-lav"}`} aria-pressed={ownerName(app) === c}>
                      {c}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}
            <div className="rounded-[22px] border-[3px] border-ink bg-white p-5 shadow-[6px_6px_0_#141019]">
              <label htmlFor="st" className="grotesk text-2xl">
                Add your screen time <span className="text-base font-medium text-ink/60">(optional)</span>
              </label>
              <p className="mt-1 text-sm text-ink/70">Instagram exports don&apos;t include it. Check Screen Time (iOS) or Digital Wellbeing (Android) for your average daily Instagram minutes.</p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <input
                  id="st"
                  inputMode="numeric"
                  value={minutes || (app.screenTime?.kind === "daily" ? String(app.screenTime.minutes) : "")}
                  onChange={(e) => {
                    const v = e.target.value.replace(/[^\d]/g, "").slice(0, 4);
                    setMinutes(v);
                    const n = Number(v);
                    setScreenTime(n > 0 && n <= 1440 ? { kind: "daily", minutes: n } : null);
                  }}
                  className="w-28 rounded-xl border-[3px] border-ink px-3 py-2 font-grotesk text-xl font-bold"
                  placeholder="e.g. 95"
                  aria-describedby="st-help"
                />
                <span id="st-help" className="font-bold">min / day</span>
              </div>
              {s.source === "demo" && <p className="mt-2 text-xs text-ink/60">Demo uses a fictional 95 min/day.</p>}
            </div>
            <FacesCard />
            {years.length > 1 && (
              <div className="rounded-[22px] border-[3px] border-ink bg-lav p-5 shadow-[6px_6px_0_#141019]">
                <p className="grotesk text-2xl">Which year?</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {years.map((y) => (
                    <button key={y} onClick={() => setYear(y)} aria-pressed={app.year === y} className={`rounded-full border-[3px] border-ink px-4 py-1.5 font-grotesk font-bold ${app.year === y ? "bg-acid" : "bg-white"}`}>
                      {y}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {s.source !== "demo" && (
              <label className="flex cursor-pointer items-start gap-3 rounded-[22px] border-[3px] border-dashed border-ink/50 p-4 text-sm">
                <input type="checkbox" checked={app.persist} onChange={(e) => void setPersist(e.target.checked)} className="mt-0.5 h-5 w-5 accent-violet" />
                <span>
                  <b>Remember on this device</b> (optional). Saves the processed data in this browser&apos;s storage so you can come back later. Off by default — clear it any time.
                </span>
              </label>
            )}
          </div>
        </div>
        <Flower className="pointer-events-none absolute -bottom-20 -right-16 w-72 animate-spin-slow" colors={[C.pink, C.violet, C.ink]} />
      </Frame>
    );
  }

  // Processing
  return (
    <Frame bg={stage.bg} fg={stage.fg}>
      <div className="relative z-10 mx-auto grid max-w-6xl items-center gap-8 lg:grid-cols-[1.4fr_1fr]">
      <div className="flex flex-col items-start" aria-live="polite">
        <div className="mb-6 flex items-center gap-4">
          <Starburst className="h-16 w-16 animate-spin-slow" fill={stage.bg === C.acid ? C.pink : C.acid} points={14} inner={0.6} />
          <p className="label-caps">
            Step {stageIdx + 1} · {app.progress?.filesProcessed ?? 0}
            {app.progress?.filesTotal ? ` / ${app.progress.filesTotal}` : ""} files read
          </p>
        </div>
        <AnimatePresence mode="wait">
          <motion.h1 key={stage.id} className="poster text-[clamp(3.2rem,8.5vw,7.5rem)]" initial={{ y: 60, opacity: 0, rotate: -2 }} animate={{ y: 0, opacity: 1, rotate: -2 }} exit={{ y: -60, opacity: 0 }} transition={{ type: "spring", stiffness: 140, damping: 16 }}>
            {stage.copy}
          </motion.h1>
        </AnimatePresence>
        <div className="mt-10 w-full max-w-3xl">
          <div className="h-8 overflow-hidden rounded-full border-[4px] border-current" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct ?? undefined} aria-label="Processing progress">
            <motion.div className="h-full" style={{ background: stage.fg === "#fff" ? C.acid : C.ink }} animate={{ width: `${pct ?? 8}%` }} transition={{ type: "spring", stiffness: 60, damping: 20 }} />
          </div>
          <div className="mt-3 flex items-center justify-between font-grotesk text-lg font-bold">
            <span>{pct !== null ? `${pct}%` : "Starting…"}</span>
            <button onClick={() => { cancelProcessing(); router.push("/import"); }} className="underline underline-offset-4" data-testid="cancel-processing">
              Cancel
            </button>
          </div>
        </div>
        <p className="mt-8 max-w-xl text-sm opacity-80">This all happens in a background worker inside your browser. Your archive isn&apos;t uploaded anywhere.</p>
      </div>
      <div className="order-first mx-auto w-[min(60vw,260px)] lg:order-none lg:w-full">
        <StageArt stage={stage.id} progress={app.progress?.progress ?? null} />
      </div>
      </div>
    </Frame>
  );
}

function Frame({ bg, fg, children, active = 2 }: { bg: string; fg: string; children: React.ReactNode; active?: 1 | 2 | 3 }) {
  return (
    <main id="main" className="relative min-h-dvh overflow-hidden transition-colors duration-700" style={{ background: bg, color: fg }}>
      <div className="bg-ink">
        <FlowHeader active={active} />
      </div>
      <Grain />
      <Ribbon className="pointer-events-none absolute -right-40 top-40 w-[520px] opacity-80" variant={1} />
      <Waves className="pointer-events-none absolute -left-32 bottom-0 h-56 w-[640px] opacity-50" />
      <Checker className="pointer-events-none absolute -bottom-10 right-[20%] h-40 w-56 rotate-12 opacity-70" cols={6} rows={4} />
      <Sparkle className="pointer-events-none absolute left-[8%] top-[30%] w-10" fill="currentColor" />
      <div className="relative px-5 py-12 md:px-10 md:py-20">{children}</div>
      <p className="relative px-5 pb-6 text-xs opacity-60 md:px-10">
        Changed your mind? <Link href="/" className="underline">Back to home</Link>
      </p>
    </main>
  );
}

/** Opt-in for authorised public profile photo lookup. Hidden when no provider is configured. */
function FacesCard() {
  const s = useAvatarSettings();
  useEffect(() => {
    checkLookupAvailable();
  }, []);
  if (!s.lookupAvailable) return null;
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-[22px] border-[3px] border-ink bg-pink p-5 shadow-[6px_6px_0_#141019]">
      <input type="checkbox" checked={s.lookupEnabled} onChange={(e) => setLookupEnabled(e.target.checked)} className="mt-1 h-5 w-5 accent-violet" data-testid="faces-optin" />
      <span>
        <span className="grotesk block text-2xl">Find the faces behind your feed</span>
        <span className="mt-1 block text-sm">
          Optional. Sends only the usernames of accounts in your Wrapped to this site&apos;s server to fetch public profile photos of business and creator accounts from Meta. No messages, counts or stats are sent.
        </span>
        {s.lookupEnabled && <span className="mt-1 block text-xs font-bold">{s.lookups} looked up{s.queued ? ` · ${s.queued} queued` : ""}</span>}
      </span>
    </label>
  );
}
