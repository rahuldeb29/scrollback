"use client";
/**
 * Small motion building blocks for the site (not the story slides):
 * scroll-triggered reveals, pointer-tilt cards and scroll parallax.
 * Every piece degrades to a static layout when the user prefers reduced motion.
 */
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef, type CSSProperties, type ReactNode } from "react";

const EASE = [0.16, 1, 0.3, 1] as const;

/** Fades and lifts its children in the first time they scroll into view. */
export function Reveal({ children, delay = 0, y = 40, rotate = 0, className, style }: { children: ReactNode; delay?: number; y?: number; rotate?: number; className?: string; style?: CSSProperties }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      style={style}
      initial={reduce ? false : { opacity: 0, y, rotate }}
      whileInView={{ opacity: 1, y: 0, rotate: 0 }}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ delay, duration: 0.8, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

/**
 * A card that tilts toward the pointer. Writes CSS variables directly (no React
 * state), so moving the mouse never re-renders anything.
 */
export function TiltCard({ children, className, style, max = 7 }: { children: ReactNode; className?: string; style?: CSSProperties; max?: number }) {
  const reduce = useReducedMotion();
  return (
    <div
      className={`tilt-card ${className ?? ""}`}
      style={style}
      onPointerMove={(e) => {
        if (reduce || e.pointerType !== "mouse") return;
        const el = e.currentTarget;
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        el.style.setProperty("--ry", `${(px * max).toFixed(2)}deg`);
        el.style.setProperty("--rx", `${(-py * max).toFixed(2)}deg`);
      }}
      onPointerLeave={(e) => {
        e.currentTarget.style.setProperty("--ry", "0deg");
        e.currentTarget.style.setProperty("--rx", "0deg");
      }}
    >
      {children}
    </div>
  );
}

/** Moves its children against the scroll direction while the section passes through the viewport. */
export function Parallax({ children, speed = 0.2, rotate = 0, className, style }: { children: ReactNode; speed?: number; rotate?: number; className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [`${speed * 100}%`, `${-speed * 100}%`]);
  const r = useTransform(scrollYProgress, [0, 1], [-rotate, rotate]);
  return (
    <div ref={ref} className={className} style={style}>
      <motion.div className="h-full w-full" style={reduce ? undefined : { y, rotate: r }}>
        {children}
      </motion.div>
    </div>
  );
}
