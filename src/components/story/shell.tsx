"use client";
/** Slide frame shared by every story poster, plus shared celebratory effects. */
import { motion } from "motion/react";
import type { ReactNode } from "react";
import type { StoryData } from "@/lib/story";
import { C, Grain, Logo } from "../graphics/art";
import { useStatic } from "./primitives";

export function Shell({ bg, fg = C.ink, label, children, footnote, d, className }: { bg: string; fg?: string; label?: string; children: ReactNode; footnote?: string; d: StoryData; className?: string }) {
  return (
    <div className={`absolute inset-0 overflow-hidden ${className ?? ""}`} style={{ background: bg, color: fg }}>
      <Drift>{children}</Drift>
      {label && (
        <div className="absolute left-[80px] top-[130px] z-10 font-grotesk text-[54px] font-extrabold uppercase leading-none tracking-[-0.01em]">{label}</div>
      )}
      <div className="absolute inset-x-[80px] bottom-[60px] z-10 flex items-end justify-between gap-6">
        <div className="flex items-center gap-3 font-grotesk text-[30px] font-extrabold opacity-80">
          <Logo className="h-[40px] w-[40px]" />
          Scrollback {d.year}
        </div>
        <div className="flex flex-col items-end gap-3 text-right">
          {footnote && <div className="max-w-[640px] font-sans text-[26px] font-medium leading-tight opacity-80">{footnote}</div>}
          {d.demo && <div className="rounded-full border-[3px] border-current px-5 py-1 font-grotesk text-[26px] font-extrabold uppercase">★ Demo data</div>}
        </div>
      </div>
      <Grain opacity={0.13} />
    </div>
  );
}

/** Slow "camera push" over the slide so every poster feels alive, never static. */
export function Drift({ children }: { children: ReactNode }) {
  const st = useStatic();
  if (st) return <>{children}</>;
  return (
    <motion.div className="absolute inset-0" initial={{ scale: 1.06 }} animate={{ scale: 1 }} transition={{ duration: 7, ease: [0.16, 1, 0.3, 1] }}>
      {children}
    </motion.div>
  );
}

export function Confetti({ count = 60, colors: palette }: { count?: number; colors?: string[] } = {}) {
  const colors = palette ?? [C.acid, C.pink, C.violet, C.tang, C.volt, "#fff"];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {Array.from({ length: count }, (_, i) => {
        const x = (i * 97) % 1080;
        const rot = (i * 53) % 360;
        return (
          <motion.div
            key={i}
            className="absolute top-[-40px] h-[34px] w-[18px] rounded-[4px]"
            style={{ left: x, background: colors[i % colors.length] }}
            initial={{ y: -60, rotate: rot, opacity: 1 }}
            animate={{ y: 2000, rotate: rot + 540, opacity: [1, 1, 0] }}
            transition={{ duration: 2.4 + (i % 7) * 0.25, delay: (i % 10) * 0.05, ease: "easeIn" }}
          />
        );
      })}
    </div>
  );
}

