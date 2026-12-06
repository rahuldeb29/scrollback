"use client";
/**
 * Full-page colour glow that follows the current story slide, so the whole
 * screen shifts colour with the story instead of just the card.
 */
import { motion } from "motion/react";

const rgba = (hex: string, a: number) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return `rgba(120,0,245,${a})`;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

export function AmbientGlow({ color }: { color: string | null }) {
  // Ink slides on an ink page would vanish; give them a violet halo instead.
  const c = !color || color.toLowerCase() === "#141019" ? "#7800F5" : color;
  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute inset-0"
      initial={false}
      animate={{
        background: `radial-gradient(55% 65% at 50% 55%, ${rgba(c, 0.55)} 0%, ${rgba(c, 0.18)} 45%, ${rgba(c, 0)} 75%)`,
      }}
      transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
    />
  );
}
