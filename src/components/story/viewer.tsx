"use client";
/**
 * Story viewer: choreographed slide transitions, segmented progress, autoplay
 * timed to each slide's reveal + reading time, tap/swipe/keyboard navigation,
 * press-and-hold to pause, skip-animation, optional sound, pause on hidden tab,
 * reduced-motion aware.
 */
import { animate, AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { SLIDE_TITLES, type SlideId, type StoryData } from "@/lib/story";
import { play, setSoundEnabled, useSoundEnabled } from "@/lib/sound";
import { Slide, SLIDE_BG } from "./slides";
import { EnterDelayContext, ScaledFrame, StaticContext } from "./primitives";
import { applyOverlay, applyStyle, isLight, Overlay, TRANSITIONS, WRAPPED_TRANSITIONS, type TransitionCtx, type TransitionKind } from "./transitions";

import { DEFAULT_REVEAL, REVEAL } from "./timing";

export interface ViewerProps {
  slides: string[];
  /** Wrapped data; required unless `renderSlide` is given. */
  data?: StoryData;
  /** Custom renderer (used by Friendship Wrapped). Receives outro actions for the slide with id "outro". */
  renderSlide?: (id: string, actions?: ReactNode) => ReactNode;
  slideBg?: (id: string) => string;
  slideTitle?: (id: string) => string;
  /** Fixed durations (ms) that override the automatic timing; 0 = never auto-advance. */
  durations?: Record<string, number>;
  /** Which transition leads into each slide. */
  transitions?: Record<string, TransitionKind>;
  label?: string;
  onClose?: () => void;
  onShare?: (id: string) => void;
  outroActions?: ReactNode;
  /** Embedded mode (landing page preview): smaller chrome, no close. */
  embedded?: boolean;
  initialIndex?: number;
  externalPause?: boolean;
  /** Called whenever the visible slide changes (used for the ambient page glow). */
  onSlideChange?: (id: string, bg: string) => void;
}

/** Relative luminance check so the progress bar stays readable on light and dark slides. */
export const isLightColor = isLight;

interface Layer {
  key: number;
  index: number;
  enter: number;
  skipped: boolean;
}

export function StoryViewer({
  slides,
  data,
  renderSlide,
  slideBg,
  slideTitle,
  durations,
  transitions = WRAPPED_TRANSITIONS,
  label = "Instagram Wrapped story",
  onClose,
  onShare,
  outroActions,
  embedded,
  initialIndex = 0,
  externalPause = false,
  onSlideChange,
}: ViewerProps) {
  const reduce = useReducedMotion();
  const sound = useSoundEnabled();
  const start = Math.min(initialIndex, slides.length - 1);
  // One state object, updated only by pure functions: [previous?, current] layers + the running transition.
  const [stage, setStage] = useState<{ layers: Layer[]; trans: { kind: TransitionKind; ctx: TransitionCtx; id: number } | null }>({
    layers: [{ key: 0, index: start, enter: 0, skipped: false }],
    trans: null,
  });
  const cur = stage.layers[stage.layers.length - 1];
  const prev = stage.layers.length > 1 ? stage.layers[0] : null;
  const trans = stage.trans;
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const [hidden, setHidden] = useState(false);
  const autoMs = useRef(DEFAULT_REVEAL * 1000 + 4000);
  const progressRef = useRef(0);
  const barRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const layerEl = (key: number) => stageRef.current?.querySelector<HTMLDivElement>(`[data-layer="${key}"]`) ?? null;
  const overlayRef = useRef<HTMLDivElement>(null);

  const index = cur.index;
  const id = slides[index];
  const bgOf = useCallback((sid: string) => (slideBg ? slideBg(sid) : SLIDE_BG[sid as SlideId]) ?? "#141019", [slideBg]);
  const titleOf = useCallback((sid: string) => (slideTitle ? slideTitle(sid) : (SLIDE_TITLES[sid as SlideId] ?? sid)), [slideTitle]);
  const bg = bgOf(id);
  const title = titleOf(id);
  const light = isLight(bg);
  const fixed = durations?.[id];
  const manual = fixed !== undefined ? fixed : id === "outro" ? 0 : null;
  const isPaused = paused || held || hidden || externalPause;

  const go = useCallback(
    (delta: number, at?: { x: number; y: number }) => {
      setStage((st) => {
        const c = st.layers[st.layers.length - 1];
        const n = Math.max(0, Math.min(slides.length - 1, c.index + delta));
        if (n === c.index) return st;
        const nextId = slides[n];
        const kind: TransitionKind = reduce ? "fade" : delta > 0 ? (transitions[nextId] ?? "circle") : "circle";
        const def = TRANSITIONS[kind];
        const ctx: TransitionCtx = { x: at?.x ?? (delta > 0 ? 92 : 8), y: at?.y ?? 50, dir: delta > 0 ? 1 : -1, bg: bgOf(nextId), title: titleOf(nextId) };
        const key = c.key + 1;
        // Rapid navigation: whatever was mid-transition is dropped, so timelines never overlap.
        return { layers: [c, { key, index: n, enter: def.duration * def.revealAt, skipped: false }], trans: { kind, ctx, id: key } };
      });
      progressRef.current = 0;
    },
    [slides, transitions, reduce, bgOf, titleOf],
  );

  const replay = useCallback(() => {
    go(-slides.length, { x: 50, y: 70 });
    setPaused(false);
  }, [go, slides.length]);

  const skip = useCallback(
    () =>
      setStage((st) => {
        const c = st.layers[st.layers.length - 1];
        return c.skipped ? st : { ...st, layers: [...st.layers.slice(0, -1), { ...c, skipped: true }] };
      }),
    [],
  );

  // Run the current transition by writing styles straight to the DOM.
  useLayoutEffect(() => {
    if (!trans) return;
    const def = TRANSITIONS[trans.kind];
    const inEl = layerEl(cur.key);
    const outEl = prev ? layerEl(prev.key) : null;
    const frame = (v: number) => {
      applyStyle(inEl, def.inStyle?.(v, trans.ctx));
      applyStyle(outEl, def.outStyle?.(v, trans.ctx));
      applyOverlay(overlayRef.current, def.overlay, v);
    };
    frame(0);
    if (trans.kind !== "fade") play("whoosh");
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      applyStyle(inEl, undefined);
      setStage((st) => (st.trans?.id === trans.id ? { layers: st.layers.slice(-1), trans: null } : st));
    };
    const ctrl = animate(0, 1, { duration: def.duration, ease: trans.kind === "rotate" || trans.kind === "fold" ? [0.65, 0, 0.35, 1] : [0.7, 0, 0.2, 1], onUpdate: frame, onComplete: finish });
    // Animation frames don't run in background tabs: never leave a half-finished transition behind.
    const t = setTimeout(finish, def.duration * 1000 + 400);
    return () => {
      ctrl.stop();
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per transition id
  }, [trans?.id]);

  useEffect(() => {
    onSlideChange?.(id, bg);
  }, [id, bg, onSlideChange]);

  // Automatic timing: reveal length + reading time for the words actually on the slide.
  useEffect(() => {
    const el = layerEl(cur.key);
    const words = (el?.textContent ?? "").trim().split(/\s+/).filter(Boolean).length;
    const reveal = cur.skipped ? 0 : (REVEAL[id] ?? DEFAULT_REVEAL) + cur.enter;
    const read = Math.max(3.2, Math.min(9, words * 0.24));
    autoMs.current = Math.round((reveal + read) * 1000);
  }, [cur.key, cur.skipped, cur.enter, id]);

  // Autoplay loop
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dur = manual ?? autoMs.current;
      const dt = Math.min(100, now - last);
      last = now;
      if (!isPaused && dur > 0) {
        progressRef.current = Math.min(1, progressRef.current + dt / dur);
        if (progressRef.current >= 1 && index < slides.length - 1) go(1);
      }
      const fill = barRef.current?.querySelector<HTMLDivElement>(`[data-seg="${index}"]`);
      if (fill) fill.style.transform = `scaleX(${dur > 0 ? progressRef.current : 1})`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPaused, manual, index, slides.length, go]);

  // Pause when tab hidden
  useEffect(() => {
    const on = () => setHidden(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);

  // Keyboard
  useEffect(() => {
    // While the share studio is open (externalPause) the story ignores the keyboard.
    if (embedded || externalPause) return;
    const on = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === " " || e.key === "k") {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key === "s") skip();
      else if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [go, onClose, embedded, skip, externalPause]);

  // Pointer: tap zones, press-and-hold, swipe
  const startPt = useRef<{ x: number; y: number; t: number } | null>(null);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button,a,input,[data-no-tap]")) return;
    startPt.current = { x: e.clientX, y: e.clientY, t: Date.now() };
    holdTimer.current = setTimeout(() => setHeld(true), 220);
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    const s = startPt.current;
    startPt.current = null;
    const wasHeld = held;
    setHeld(false);
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const at = { x: ((e.clientX - rect.left) / rect.width) * 100, y: ((e.clientY - rect.top) / rect.height) * 100 };
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
      go(dx < 0 ? 1 : -1, { x: dx < 0 ? 100 : 0, y: at.y });
      return;
    }
    if (wasHeld || Date.now() - s.t > 400) return;
    play("tap");
    go(e.clientX - rect.left < rect.width * 0.3 ? -1 : 1, at);
  };
  const onPointerCancel = () => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    startPt.current = null;
    setHeld(false);
  };

  const def = trans ? TRANSITIONS[trans.kind] : null;
  const renderLayer = (L: Layer, role: "cur" | "prev") => {
    const sid = slides[L.index];
    const z = role === "cur" ? (def?.outOnTop ? 1 : 2) : def?.outOnTop ? 2 : 1;
    const actions = sid === "outro" ? <OutroActions actions={outroActions} onReplay={replay} /> : undefined;
    return (
      <div
        key={`layer-${L.key}`}
        data-layer={L.key}
        className="absolute inset-0 overflow-hidden will-change-transform"
        style={{ background: bgOf(sid), zIndex: z, backfaceVisibility: "hidden" }}
        aria-hidden={role === "prev" || undefined}
      >
        <StaticContext.Provider value={L.skipped}>
          <EnterDelayContext.Provider value={reduce ? 0 : L.enter}>
            <ScaledFrame key={L.skipped ? "s" : "a"} className="h-full w-full">
              {renderSlide ? renderSlide(sid, actions) : data ? <Slide id={sid as SlideId} d={data} actions={actions} /> : null}
            </ScaledFrame>
          </EnterDelayContext.Provider>
        </StaticContext.Provider>
      </div>
    );
  };

  return (
    <div className={`relative flex h-full w-full flex-col ${embedded ? "" : "safe-pt"}`} role="region" aria-roledescription="story" aria-label={`${label}, slide ${index + 1} of ${slides.length}: ${title}`}>
      <motion.div
        ref={stageRef}
        className="relative mx-auto h-full w-full touch-pan-y select-none overflow-hidden rounded-[18px] border-[3px] border-ink bg-ink shadow-[0_30px_80px_rgba(0,0,0,.5)] [container-type:size] sm:rounded-[24px]"
        style={{ aspectRatio: "9 / 16", maxHeight: "100%", maxWidth: embedded ? "100%" : "min(100%, calc((100dvh - 24px) * 9 / 16))" }}
        animate={{ scale: held && !reduce ? 0.975 : 1 }}
        transition={{ type: "spring", stiffness: 400, damping: 30 }}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onPointerLeave={onPointerCancel}
        onContextMenu={(e) => e.preventDefault()}
      >
        {prev && renderLayer(prev, "prev")}
        {renderLayer(cur, "cur")}
        {trans && def?.overlay && (
          <div ref={overlayRef} key={`overlay-${trans.id}`} className="absolute inset-0 z-[5]" aria-hidden>
            <Overlay kind={def.overlay} ctx={trans.ctx} />
          </div>
        )}

        {/* Progress */}
        <div ref={barRef} className="absolute inset-x-3 top-3 z-20 flex gap-1" aria-hidden>
          {slides.map((s, i) => (
            <div key={s + i} className={`h-[4px] flex-1 overflow-hidden rounded-full transition-colors duration-500 ${light ? "bg-ink/20" : "bg-white/30"}`}>
              <div data-seg={i} className={`h-full w-full origin-left rounded-full transition-colors duration-500 will-change-transform ${light ? "bg-ink" : "bg-white"}`} style={{ transform: `scaleX(${i < index ? 1 : 0})` }} />
            </div>
          ))}
        </div>

        {/* Controls */}
        <div className="absolute right-2 top-6 z-30 flex gap-1.5" data-no-tap>
          <IconBtn label={sound ? "Mute sound" : "Turn sound on"} onClick={() => setSoundEnabled(!sound)} pressed={sound}>
            {sound ? (
              <path d="M4 9h4l5-4v14l-5-4H4zM16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            ) : (
              <path d="M4 9h4l5-4v14l-5-4H4zM16 9l5 6M21 9l-5 6" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            )}
          </IconBtn>
          {!cur.skipped && id !== "outro" && (
            <IconBtn label="Skip animation" onClick={skip}>
              <path d="M5 5l8 7-8 7zM13 5l8 7-8 7z" fill="currentColor" />
            </IconBtn>
          )}
          <IconBtn label={isPaused && !hidden ? "Play" : "Pause"} onClick={() => setPaused((p) => !p)}>
            {paused ? <path d="M8 5v14l11-7z" fill="currentColor" /> : <path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor" />}
          </IconBtn>
          {onShare && (
            <IconBtn
              label="Share this slide"
              onClick={() => onShare(id)}
            >
              <path d="M12 3v12M7 8l5-5 5 5M5 14v5h14v-5" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </IconBtn>
          )}
          {onClose && (
            <IconBtn label="Close story" onClick={onClose}>
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
            </IconBtn>
          )}
        </div>
        <AnimatePresence>
          {held && <motion.div key="held" className="pointer-events-none absolute inset-0 z-10 bg-black/15" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />}
        </AnimatePresence>
        <AnimatePresence>
          {paused && !embedded && (
            <motion.div
              key="paused"
              className="pointer-events-none absolute left-1/2 top-1/2 z-30 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-ink/85 px-5 py-2 font-grotesk text-sm font-extrabold uppercase tracking-wide text-white backdrop-blur-sm"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: [0, 1, 1, 0], scale: [0.8, 1, 1, 0.95] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.8, times: [0, 0.12, 0.75, 1] }}
            >
              Paused · tap ▶ to resume
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {!embedded && (
        <div className="mt-3 flex items-center justify-center gap-3 text-sm text-white/70 sm:hidden">
          <span>
            {index + 1} / {slides.length}
          </span>
        </div>
      )}
      {/* Off-canvas navigation buttons for keyboard / screen reader users */}
      <div className="sr-only">
        <button onClick={() => go(-1)}>Previous slide</button>
        <button onClick={() => go(1)}>Next slide</button>
      </div>
      <ViewerNav index={index} total={slides.length} go={go} embedded={embedded} />
    </div>
  );
}

function OutroActions({ actions, onReplay }: { actions: ReactNode; onReplay: () => void }) {
  return (
    <div data-no-tap className="flex flex-col gap-[26px]">
      {actions}
      <button type="button" onClick={onReplay} className="w-full rounded-[30px] border-[6px] border-ink bg-white py-[30px] font-grotesk text-[52px] font-extrabold uppercase text-ink shadow-[10px_10px_0_#141019] transition-transform active:translate-x-[6px] active:translate-y-[6px] active:shadow-none">
        ↺ Replay
      </button>
    </div>
  );
}

function ViewerNav({ index, total, go, embedded }: { index: number; total: number; go: (d: number) => void; embedded?: boolean }) {
  return (
    <div className={`pointer-events-none absolute inset-y-0 z-30 hidden items-center justify-between ${embedded ? "-inset-x-6 md:flex" : "-inset-x-20 lg:flex"}`}>
      <button
        type="button"
        onClick={() => go(-1)}
        disabled={index === 0}
        aria-label="Previous slide"
        className="group pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full border-[3px] border-ink bg-white text-ink shadow-[3px_3px_0_#141019] transition hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[5px_5px_0_#141019] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-30"
      >
        <span className="transition-transform group-hover:-translate-x-0.5">←</span>
      </button>
      <button
        type="button"
        onClick={() => go(1)}
        disabled={index === total - 1}
        aria-label="Next slide"
        className="group pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full border-[3px] border-ink bg-acid text-ink shadow-[3px_3px_0_#141019] transition hover:-translate-y-0.5 hover:shadow-[5px_5px_0_#141019] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-30"
      >
        <span className="transition-transform group-hover:translate-x-0.5">→</span>
      </button>
    </div>
  );
}

function IconBtn({ label, onClick, children, pressed }: { label: string; onClick: () => void; children: ReactNode; pressed?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="flex h-10 w-10 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-sm transition hover:scale-110 hover:bg-black/55 active:scale-90"
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5">
        {children}
      </svg>
    </button>
  );
}
