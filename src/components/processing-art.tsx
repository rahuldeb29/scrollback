"use client";
/**
 * One illustration per real worker stage. Nothing here waits or fakes progress:
 * the stage id and the progress fraction come straight from the parser worker,
 * and the art simply reflects them.
 */
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { StageId } from "@/lib/parser/pipeline";
import { C, Clock, Moon, PixelHeart, ReelCards, Sparkle, Starburst } from "./graphics/art";
import { MemeCritter } from "./graphics/critters";
import { InstagramLogo } from "./graphics/instagram-logo";

const loop = { repeat: Infinity, ease: "easeInOut" } as const;

function Zip({ p }: { p: number }) {
  // The lid opens further as more files are read; files fly out of the box.
  return (
    <div className="relative h-full w-full">
      {[0, 1, 2, 3, 4].map((i) => (
        <motion.div
          key={i}
          className="absolute left-[38%] top-[40%] h-[22%] w-[18%] rounded-md border-[3px] border-ink"
          style={{ background: [C.acid, C.pink, C.lav, C.tang, C.cream][i] }}
          animate={{ x: [0, (i - 2) * 46], y: [0, -150 - (i % 2) * 40], rotate: [0, (i - 2) * 18], opacity: [0, 1, 0] }}
          transition={{ ...loop, duration: 1.8, delay: i * 0.34 }}
        />
      ))}
      <div className="absolute bottom-[8%] left-[18%] h-[44%] w-[64%] rounded-xl border-[4px] border-ink bg-tang shadow-[8px_8px_0_#141019]">
        <div className="absolute inset-x-[44%] top-0 h-full border-x-[3px] border-dashed border-ink/70" />
        <p className="absolute bottom-3 left-0 right-0 text-center font-grotesk text-2xl font-extrabold text-ink">.ZIP</p>
        <span className="absolute left-3 top-3 flex h-10 w-10 items-center justify-center rounded-lg border-[3px] border-ink bg-white">
          <InstagramLogo size={24} variant="gradient" decorative />
        </span>
      </div>
      <motion.div
        className="absolute bottom-[50%] left-[16%] h-[12%] w-[68%] origin-left rounded-lg border-[4px] border-ink bg-acid"
        animate={{ rotate: -12 - p * 40 }}
        transition={{ type: "spring", stiffness: 80, damping: 12 }}
      />
    </div>
  );
}

function Hearts() {
  return (
    <div className="relative h-full w-full">
      <motion.div className="absolute inset-[18%]" animate={{ scale: [1, 1.08, 1, 1.12, 1] }} transition={{ ...loop, duration: 1.2 }}>
        <PixelHeart className="h-full w-full" />
      </motion.div>
      {Array.from({ length: 9 }, (_, i) => (
        <motion.span
          key={i}
          className="absolute text-4xl"
          style={{ left: `${8 + ((i * 37) % 84)}%`, bottom: "6%", color: i % 2 ? C.pink : C.ink }}
          animate={{ y: [0, -260], opacity: [0, 1, 0], scale: [0.6, 1.1, 0.8] }}
          transition={{ ...loop, ease: "easeOut", duration: 2.2, delay: i * 0.25 }}
        >
          ♥
        </motion.span>
      ))}
    </div>
  );
}

function Night() {
  return (
    <div className="relative h-full w-full">
      {Array.from({ length: 14 }, (_, i) => (
        <motion.span key={i} className="absolute h-2 w-2 rounded-full bg-cream" style={{ left: `${(i * 53) % 96}%`, top: `${(i * 29) % 80}%` }} animate={{ opacity: [0.2, 1, 0.2] }} transition={{ ...loop, duration: 1.4 + (i % 4) * 0.4, delay: i * 0.1 }} />
      ))}
      <motion.div className="absolute inset-[22%]" animate={{ rotate: [-8, 8, -8], y: [0, -10, 0] }} transition={{ ...loop, duration: 4 }}>
        <Moon className="h-full w-full" />
      </motion.div>
    </div>
  );
}

function Stamps() {
  return (
    <div className="relative h-full w-full">
      <motion.div className="absolute inset-[16%]" animate={{ rotate: 360 }} transition={{ repeat: Infinity, ease: "linear", duration: 6 }}>
        <Clock className="h-full w-full" />
      </motion.div>
      {["00:14", "02:03", "13:37", "23:59"].map((t, i) => (
        <motion.span
          key={t}
          className="absolute rounded-full border-[3px] border-ink bg-white px-3 py-1 font-grotesk text-lg font-extrabold text-ink"
          style={{ left: `${[2, 62, 4, 60][i]}%`, top: `${[8, 14, 74, 80][i]}%` }}
          animate={{ y: [0, -8, 0], rotate: [-4, 4, -4] }}
          transition={{ ...loop, duration: 2 + i * 0.3 }}
        >
          {t}
        </motion.span>
      ))}
    </div>
  );
}

function Bubbles({ dense }: { dense?: boolean }) {
  // Chat bubbles with abstract dots only — never real message text.
  const n = dense ? 6 : 5;
  return (
    <div className="relative flex h-full w-full flex-col justify-center gap-3 px-[8%]">
      {Array.from({ length: n }, (_, i) => (
        <motion.div
          key={i}
          className={`flex h-12 items-center gap-1.5 rounded-[22px] border-[3px] border-ink px-4 ${i % 2 ? "self-end rounded-br-md" : "self-start rounded-bl-md"}`}
          style={{ background: i % 2 ? C.pink : "#fff", width: `${42 + ((i * 17) % 34)}%` }}
          animate={{ opacity: [0, 1, 1, 0], y: [20, 0, 0, -10], scale: [0.8, 1, 1, 0.95] }}
          transition={{ ...loop, duration: 3.2, delay: i * 0.4, times: [0, 0.15, 0.8, 1] }}
        >
          {[0, 1, 2].map((d) => (
            <motion.span key={d} className="h-2.5 w-2.5 rounded-full bg-ink" animate={{ y: [0, -4, 0] }} transition={{ ...loop, duration: 0.7, delay: d * 0.12 }} />
          ))}
        </motion.div>
      ))}
    </div>
  );
}

function Reels() {
  return (
    <div className="relative h-full w-full overflow-hidden">
      <motion.div className="absolute inset-x-[18%] top-0 flex flex-col gap-4" animate={{ y: ["0%", "-50%"] }} transition={{ repeat: Infinity, ease: "linear", duration: 2.4 }}>
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex aspect-[9/12] shrink-0 items-center justify-center rounded-2xl border-[3px] border-ink" style={{ background: [C.acid, C.pink, C.lav, C.violet][i % 4] }}>
            <span className="text-4xl text-ink">▶</span>
          </div>
        ))}
      </motion.div>
      <ReelCards className="absolute -bottom-4 -right-6 w-[46%]" />
    </div>
  );
}

function Silhouettes() {
  const ids = ["chill-guy", "meme-dealer", "side-eye-cat", "dramatic-cat"] as const;
  return (
    <div className="relative h-full w-full">
      <Starburst className="absolute inset-[6%] animate-spin-slow" fill={C.pink} points={18} inner={0.72} />
      {ids.map((id, i) => (
        <motion.div
          key={id}
          className="absolute inset-[18%]"
          style={{ filter: "brightness(0)" }}
          animate={{ opacity: [0, 1, 1, 0], scale: [0.85, 1, 1, 1.05] }}
          transition={{ ...loop, duration: 3.2, delay: i * 0.8, times: [0, 0.1, 0.22, 0.3], repeatDelay: 0 }}
        >
          <MemeCritter id={id} className="h-full w-full" />
        </motion.div>
      ))}
      <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 poster text-8xl text-acid [-webkit-text-stroke:3px_#141019]">?</span>
    </div>
  );
}

function Poster() {
  return (
    <div className="relative h-full w-full">
      <motion.div
        className="absolute inset-x-[22%] inset-y-[4%] overflow-hidden rounded-[22px] border-[4px] border-ink bg-violet shadow-[10px_10px_0_#141019]"
        initial={{ rotate: -14, y: 60, scale: 0.8 }}
        animate={{ rotate: -4, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 120, damping: 12 }}
      >
        <div className="absolute inset-x-4 top-4 flex gap-1">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="h-1 flex-1 rounded-full bg-white/80" />
          ))}
        </div>
        <p className="absolute left-4 top-12 poster text-5xl text-acid">2026</p>
        <p className="absolute left-4 top-28 poster text-3xl text-white">Wrapped</p>
        <Starburst className="absolute -bottom-10 -right-10 h-40 w-40" fill={C.acid} points={14} inner={0.6} />
      </motion.div>
      <motion.div className="absolute left-[8%] top-[10%] w-12" animate={{ scale: [0.6, 1.2, 0.6], rotate: [0, 90, 180] }} transition={{ ...loop, duration: 1.6 }}>
        <Sparkle className="w-full" />
      </motion.div>
    </div>
  );
}

function Faces() {
  // Abstract portrait frames filling in — generated shapes only, never faces.
  return (
    <div className="relative h-full w-full">
      {[0, 1, 2, 3, 4].map((i) => (
        <motion.div
          key={i}
          className="absolute aspect-square overflow-hidden rounded-full border-[4px] border-ink"
          style={{ width: `${[38, 26, 26, 22, 22][i]}%`, left: `${[31, 6, 68, 14, 64][i]}%`, top: `${[30, 10, 12, 66, 64][i]}%`, background: `conic-gradient(${C.pink}, ${C.violet}, ${C.acid}, ${C.tang}, ${C.pink})` }}
          animate={{ scale: [0.6, 1, 1], rotate: [0, 0, 360] }}
          transition={{ duration: 3, delay: i * 0.15, repeat: Infinity, ease: "easeInOut" }}
        >
          <div className="absolute inset-[10%] rounded-full bg-cream" />
          <div className="absolute left-1/2 top-[28%] h-[26%] w-[26%] -translate-x-1/2 rounded-full bg-ink/80" />
          <div className="absolute bottom-[-18%] left-1/2 h-[46%] w-[60%] -translate-x-1/2 rounded-t-full bg-ink/80" />
        </motion.div>
      ))}
    </div>
  );
}

/** The illustration for the current stage, cross-fading between stages. */
export function StageArt({ stage, progress }: { stage: StageId; progress: number | null }) {
  const reduce = useReducedMotion();
  const art: Record<StageId, React.ReactNode> = {
    unpack: <Zip p={progress ?? 0} />,
    likes: <Hearts />,
    night: <Night />,
    timestamps: <Stamps />,
    social: <Bubbles />,
    bestie: <Bubbles dense />,
    reels: <Reels />,
    meme: <Silhouettes />,
    faces: <Faces />,
    ready: <Poster />,
  };
  return (
    <div className="pointer-events-none relative aspect-square w-full max-w-[420px]" aria-hidden>
      <AnimatePresence mode="wait">
        <motion.div
          key={stage}
          className="absolute inset-0"
          initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.7, rotate: -10 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 1.15, rotate: 8 }}
          transition={{ type: "spring", stiffness: 160, damping: 18 }}
        >
          {art[stage]}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
