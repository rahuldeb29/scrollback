"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { clearAllData, useApp } from "@/lib/store";
import { DISCLAIMER } from "@/lib/site";
import { StickerLink, Wordmark, StickerButton, DemoBadge } from "./ui";
import { Checker, Starburst } from "./graphics/art";

export function SiteNav({ cream }: { cream?: boolean }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const links = [
    { href: "/#how", label: "How it works" },
    { href: "/privacy", label: "Privacy" },
    { href: "/demo", label: "Try demo" },
  ];
  return (
    <header className={`relative z-40 ${cream ? "bg-cream text-ink" : "text-white"}`}>
      <nav className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-5 py-4 md:px-10" aria-label="Main">
        <Wordmark dark={cream} />
        <div className="hidden items-center gap-7 md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="nav-link font-grotesk text-[15px] font-bold uppercase tracking-wide" aria-current={path === l.href ? "page" : undefined}>
              {l.label}
            </Link>
          ))}
          <StickerLink href="/import" tone="acid" size="sm">
            Get my Wrapped
          </StickerLink>
        </div>
        <button className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-current md:hidden" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="mobile-menu" aria-label="Menu">
          <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden>
            {open ? <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /> : <path d="M4 7h16M4 12h16M4 17h10" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />}
          </svg>
        </button>
      </nav>
      {open && (
        <div id="mobile-menu" className="absolute inset-x-3 top-[72px] z-50 flex flex-col gap-2 rounded-2xl border-[3px] border-ink bg-cream p-4 text-ink shadow-[6px_6px_0_#141019] md:hidden">
          {links.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 font-grotesk text-lg font-extrabold uppercase hover:bg-acid">
              {l.label}
            </Link>
          ))}
          <Link href="/faq" onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 font-grotesk text-lg font-extrabold uppercase hover:bg-acid">
            FAQ
          </Link>
          <StickerLink href="/import" tone="pink" className="mt-2 w-full">
            Get my Wrapped
          </StickerLink>
        </div>
      )}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden border-t-[3px] border-white/10 bg-ink px-5 pb-10 pt-14 text-white md:px-10">
      <div className="mx-auto grid max-w-[1440px] gap-10 md:grid-cols-[1.2fr_1fr_1fr]">
        <div>
          <Wordmark />
          <p className="mt-4 max-w-sm text-white/70">Your year. Unfiltered. An unofficial, privacy-first Instagram Wrapped that runs in your browser.</p>
        </div>
        <div className="flex flex-col gap-2 font-grotesk font-bold">
          <Link href="/import" className="hover:text-acid">Import data</Link>
          <Link href="/demo" className="hover:text-acid">Try the demo</Link>
          <Link href="/faq" className="hover:text-acid">FAQ</Link>
          <Link href="/privacy" className="hover:text-acid">Privacy policy</Link>
        </div>
        <div className="flex flex-col gap-3">
          <ClearDataButton />
          <p className="text-xs text-white/50">Clearing removes imported records, stats and any data you chose to remember on this device.</p>
        </div>
      </div>
      <p className="mx-auto mt-10 max-w-[1440px] border-t border-white/10 pt-6 text-xs leading-relaxed text-white/50">{DISCLAIMER}</p>
    </footer>
  );
}

export function ClearDataButton({ className, compact }: { className?: string; compact?: boolean }) {
  const app = useApp();
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const has = !!app.archive || app.persist;
  if (!has) return compact ? null : <p className="text-sm text-white/60">No imported data in this browser.</p>;
  if (confirm)
    return (
      <div className={`flex flex-wrap items-center gap-2 ${className ?? ""}`} role="alertdialog" aria-label="Confirm clearing data">
        <span className="text-sm font-semibold">Clear everything?</span>
        <StickerButton
          tone="pink"
          size="sm"
          onClick={async () => {
            await clearAllData();
            setConfirm(false);
            router.push("/?cleared=1");
          }}
        >
          Yes, clear
        </StickerButton>
        <StickerButton tone="white" size="sm" onClick={() => setConfirm(false)}>
          Cancel
        </StickerButton>
      </div>
    );
  return (
    <StickerButton tone="pink" size="sm" className={className} onClick={() => setConfirm(true)}>
      🗑 Clear my data
    </StickerButton>
  );
}

/**
 * Pages that need imported data. Waits for hydration (opt-in persistence),
 * then redirects to /import with an explanation if nothing is loaded.
 */
export function RequireData({ children }: { children: ReactNode }) {
  const app = useApp();
  const router = useRouter();
  const missing = app.hydrated && !app.archive && app.phase !== "processing";
  useEffect(() => {
    if (missing) router.replace("/import?need=data");
    else if (app.hydrated && app.phase === "processing" && !app.archive) router.replace("/processing");
  }, [missing, app.hydrated, app.phase, app.archive, router]);
  if (!app.archive) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-ink p-6 text-center text-white">
        <Starburst className="h-24 w-24 animate-spin-slow" fill="#E5FF32" />
        <p className="font-grotesk text-xl font-bold">{missing ? "No Instagram data loaded yet — taking you to the import page…" : "Loading…"}</p>
      </div>
    );
  }
  return <>{children}</>;
}

/** Slim top bar for in-app pages (wrapped/dashboard/etc.). */
export function AppBar({ title, right }: { title?: string; right?: ReactNode }) {
  const app = useApp();
  return (
    <header className="sticky top-0 z-40 border-b-[3px] border-ink bg-ink/90 text-white backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:gap-x-6 md:px-8">
        <Wordmark className="gap-2 max-sm:[&>span.grotesk]:text-xl max-sm:[&>svg]:h-7 max-sm:[&>svg]:w-7" />
        {title && <span className="hidden font-grotesk text-lg font-extrabold uppercase text-white/60 md:inline">/ {title}</span>}
        {app.archive?.source === "demo" && <DemoBadge />}
        <nav className="no-scrollbar -mx-4 flex w-[calc(100%+2rem)] items-center gap-1 overflow-x-auto px-3 text-sm sm:mx-0 sm:ml-auto sm:w-auto sm:flex-wrap sm:overflow-visible sm:px-0" aria-label="App">
          {[
            ["/wrapped", "Wrapped"],
            ["/dashboard", "Stats"],
            ["/meme-personality", "Meme"],
            ["/friendship", "Friends"],
            ["/roast", "Roast"],
            ["/share", "Share"],
          ].map(([href, label]) => (
            <Link key={href} href={href} className="shrink-0 rounded-lg px-2.5 py-1.5 font-grotesk font-bold uppercase hover:bg-white/10">
              {label}
            </Link>
          ))}
          {right}
        </nav>
      </div>
    </header>
  );
}

export function EdgeChecker({ className }: { className?: string }) {
  return <Checker className={`pointer-events-none absolute ${className ?? ""}`} a="#141019" b="#E5FF32" cols={6} rows={6} warp={0.25} />;
}
