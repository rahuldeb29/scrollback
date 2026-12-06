"use client";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import type { MetricStatus } from "@/lib/types";
import { ArrowRight, Logo } from "./graphics/art";

type Tone = "acid" | "pink" | "violet" | "cream" | "tang" | "volt" | "ink" | "white";

const TONES: Record<Tone, { bg: string; fg: string; shadow: string }> = {
  acid: { bg: "#E5FF32", fg: "#141019", shadow: "#FF56C7" },
  pink: { bg: "#FF56C7", fg: "#141019", shadow: "#FF793D" },
  violet: { bg: "#7800F5", fg: "#FFFFFF", shadow: "#E5FF32" },
  cream: { bg: "#FFF5DE", fg: "#141019", shadow: "#E5FF32" },
  tang: { bg: "#FF793D", fg: "#141019", shadow: "#141019" },
  volt: { bg: "#343CFF", fg: "#FFFFFF", shadow: "#E5FF32" },
  ink: { bg: "#141019", fg: "#FFFFFF", shadow: "#E5FF32" },
  white: { bg: "#FFFFFF", fg: "#141019", shadow: "#141019" },
};

function toneStyle(tone: Tone, shadow?: string) {
  const t = TONES[tone];
  return { background: t.bg, color: t.fg, ["--btn-shadow" as string]: shadow ?? t.shadow } as React.CSSProperties;
}

type BtnProps = { tone?: Tone; shadow?: string; arrow?: boolean; size?: "md" | "lg" | "sm"; className?: string; children: ReactNode };
const sizes = { sm: "min-h-10 px-4 py-2 text-sm rounded-[11px]", md: "text-base", lg: "min-h-16 px-7 text-lg md:text-xl" };

export function StickerLink({ tone = "acid", shadow, arrow, size = "md", className, children, ...rest }: BtnProps & Omit<ComponentProps<typeof Link>, "className" | "children">) {
  return (
    <Link {...rest} className={`btn-sticker ${sizes[size]} ${className ?? ""}`} style={toneStyle(tone, shadow)}>
      {children}
      {arrow && <ArrowRight className="h-5 w-5" />}
    </Link>
  );
}

export function StickerButton({ tone = "acid", shadow, arrow, size = "md", className, children, ...rest }: BtnProps & Omit<ComponentProps<"button">, "className" | "children">) {
  return (
    <button type="button" {...rest} className={`btn-sticker ${sizes[size]} ${className ?? ""}`} style={toneStyle(tone, shadow)}>
      {children}
      {arrow && <ArrowRight className="h-5 w-5" />}
    </button>
  );
}

export function YearSticker({ year = 2026, className }: { year?: number; className?: string }) {
  return (
    <span className={`inline-block -rotate-6 rounded-full border-2 border-ink bg-acid px-2.5 py-0.5 font-grotesk text-sm font-extrabold italic text-ink shadow-[2px_2px_0_#141019] ${className ?? ""}`}>
      {year}
    </span>
  );
}

export function Wordmark({ className, dark }: { className?: string; dark?: boolean }) {
  return (
    <Link href="/" className={`group inline-flex items-center gap-2.5 ${dark ? "text-ink" : "text-white"} ${className ?? ""}`} aria-label="Scrollback home">
      <Logo className="h-8 w-8 transition-transform group-hover:-rotate-12" />
      <span className="grotesk text-2xl">Scrollback</span>
      <YearSticker />
    </Link>
  );
}

const STATUS_LABEL: Record<MetricStatus, { text: string; cls: string }> = {
  recorded: { text: "Recorded", cls: "bg-acid text-ink" },
  calculated: { text: "Calculated", cls: "bg-lav text-ink" },
  estimated: { text: "Estimate", cls: "bg-tang text-ink" },
  partial: { text: "Partial", cls: "bg-pink text-ink" },
  unavailable: { text: "Unavailable", cls: "bg-white/15 text-white" },
};

export function StatusPill({ status, className }: { status: MetricStatus; className?: string }) {
  const s = STATUS_LABEL[status];
  return <span className={`inline-flex items-center rounded-full border border-ink/40 px-2 py-0.5 font-grotesk text-[11px] font-bold uppercase tracking-wide ${s.cls} ${className ?? ""}`}>{s.text}</span>;
}

export function DemoBadge({ className }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border-2 border-ink bg-acid px-2.5 py-0.5 font-grotesk text-xs font-extrabold uppercase text-ink ${className ?? ""}`}>
      ★ Demo data
    </span>
  );
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={`label-caps text-sm tracking-wide ${className ?? ""}`}>{children}</p>;
}
