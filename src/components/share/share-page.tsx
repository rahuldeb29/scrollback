"use client";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { play } from "@/lib/sound";
import { usePrefetchProfiles } from "../profile-photos";
import { buildSlides, SLIDE_TITLES, type SlideId } from "@/lib/story";
import { useStoryData } from "@/lib/use-story";
import { ownerName, setFriend, setSharePrefs, useApp } from "@/lib/store";
import { friendshipStats, listFriends } from "@/lib/friendship";
import { generateRoasts, type RoastTone } from "@/lib/roast";
import { FORMATS, canCopyImage, copyBlob, downloadBlob, renderToPngBlob, shareBlob, type FormatId } from "@/lib/export";
import { AppBar } from "../site";
import { Toggle } from "../controls";
import { ScaledFrame, StaticContext } from "../story/primitives";
import { recapRows } from "../story/slides";
import { useFriendNames } from "../friendship/experience";
import { StickerButton } from "../ui";
import { ShareStudio } from "./studio";
import { friendshipTarget, roastTarget, wrappedTarget, type ShareTarget } from "./targets";
import { ArchetypeShareCard, FriendshipShareCard, MemeShareCard, RecapCard, RoastCard, SlideCard, THEMES } from "./cards";

type CardKind = "slide" | "recap" | "meme" | "archetype" | "friendship" | "roast";

const CARD_LABEL: Record<CardKind, string> = {
  slide: "Story slide",
  recap: "Recap",
  meme: "Meme personality",
  archetype: "Personality",
  friendship: "Friendship",
  roast: "Roast",
};

export function SharePage() {
  const app = useApp();
  const data = useStoryData();
  usePrefetchProfiles(data);
  const [kind, setKind] = useState<CardKind>("recap");
  const [slide, setSlide] = useState<SlideId>("recap");
  const [format, setFormat] = useState<FormatId>("story");
  const [themeId, setThemeId] = useState(THEMES[0].id);
  const [tone, setTone] = useState<RoastTone>("funny");
  const [roastId, setRoastId] = useState<string | null>(null);
  const [include, setInclude] = useState<string[] | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);
  const [ok, setOk] = useState(false);
  const [studio, setStudio] = useState<ShareTarget | null>(null);

  // Read the initial card from the URL (no personal data is ever put in the URL).
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const c = q.get("card") as CardKind | null;
    const s = q.get("slide") as SlideId | null;
    const r = q.get("roast");
    const t = q.get("tone") as RoastTone | null;
    /* eslint-disable react-hooks/set-state-in-effect -- one-time sync from the URL on mount */
    if (s && s in SLIDE_TITLES) {
      setKind("slide");
      setSlide(s === "outro" ? "recap" : s);
    } else if (c && c in CARD_LABEL) setKind(c);
    if (t === "wholesome" || t === "funny" || t === "savage") setTone(t);
    if (r) setRoastId(r);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const slides = useMemo(() => (data ? buildSlides(data).filter((s): s is SlideId => s !== "outro") : []), [data]);
  const rows = useMemo(() => (data ? recapRows(data) : []), [data]);
  const owner = ownerName(app);
  const range = data?.stats.range;
  const friends = useMemo(() => (app.archive && range ? listFriends(app.archive, owner, range) : []), [app.archive, owner, range]);
  const friendId = app.friendId ?? friends[0]?.id ?? null;
  const conv = friendId ? app.archive?.conversations.find((c) => c.id === friendId) : undefined;
  const fstats = useMemo(() => (conv && owner && range ? friendshipStats(conv, owner, range) : null), [conv, owner, range]);
  const names = useFriendNames(fstats?.friend ?? "", owner ?? "");
  const roasts = useMemo(() => (data ? generateRoasts(data.stats, tone) : []), [data, tone]);
  const roast = roasts.find((r) => r.id === roastId) ?? roasts[0] ?? null;

  if (!data) return null;
  const fmt = FORMATS[format];
  const size = { w: fmt.w, h: fmt.h };
  const theme = THEMES.find((t) => t.id === themeId) ?? THEMES[0];
  const activeSlide: SlideId = (slides as SlideId[]).includes(slide) ? slide : slides[0];

  const available: Record<CardKind, string | null> = {
    slide: slides.length ? null : "No slides available.",
    recap: null,
    meme: data.personality?.meme ? null : "Not enough data for a meme personality.",
    archetype: data.personality?.archetype ? null : "Not enough data for a personality.",
    friendship: fstats ? null : "Needs one-to-one messages in your export.",
    roast: roast ? null : "Not enough data for a roast.",
  };

  const card: ReactNode = (() => {
    switch (kind) {
      case "slide":
        return <SlideCard id={activeSlide} d={data} size={size} theme={theme} />;
      case "recap":
        return <RecapCard d={data} size={size} theme={theme} include={include ?? undefined} />;
      case "meme":
        return <MemeShareCard d={data} size={size} />;
      case "archetype":
        return <ArchetypeShareCard d={data} size={size} />;
      case "friendship":
        return fstats ? <FriendshipShareCard d={data} size={size} f={fstats} names={names} theme={theme} /> : null;
      case "roast":
        return roast ? <RoastCard d={data} size={size} roast={roast} theme={theme} /> : null;
    }
  })();

  const filename = `scrollback-${data.year}-${kind === "slide" ? activeSlide : kind}-${format}.png`;
  const render = () => renderToPngBlob(card, size.w, size.h);
  const run = async (fn: (b: Blob) => Promise<string>) => {
    setBusy(true);
    setStatus("Rendering…");
    setOk(false);
    try {
      const msg = await fn(await render());
      setStatus(msg);
      if (!/cancel|blocked/i.test(msg)) {
        setDone((n) => n + 1);
        setOk(true);
        play("confetti");
      }
    } catch {
      setStatus("Couldn't create the image. Try again, or try a different format.");
    } finally {
      setBusy(false);
    }
  };
  // The full story behind the current card, for photo + animation export in the studio.
  const storyTarget = (): ShareTarget | null => {
    switch (kind) {
      case "slide":
        return activeSlide ? wrappedTarget(activeSlide, data) : null;
      case "recap":
      case "meme":
      case "archetype":
        return wrappedTarget(kind, data);
      case "friendship":
        return fstats ? friendshipTarget("f-recap", fstats, data, owner ?? "") : null;
      case "roast":
        return roast ? roastTarget(roast, data) : null;
    }
  };
  const themable = kind !== "meme" && kind !== "archetype" && !(kind === "slide" && format === "story");

  return (
    <div className="min-h-dvh bg-ink text-white">
      <AppBar title="Share" />
      <main id="main" className="mx-auto grid max-w-[1440px] gap-8 px-4 pb-24 pt-8 md:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)]">
        {/* Preview */}
        <section aria-label="Preview" className="order-1 lg:order-2">
          <div className="lg:sticky lg:top-24">
            <div className="flex items-center justify-between">
              <p className="label-caps text-acid">Preview · {fmt.w}×{fmt.h}</p>
              {data.demo && <span className="text-xs text-white/60">Demo data is labelled on the image</span>}
            </div>
            <div className="relative mt-3 flex items-center justify-center overflow-hidden rounded-[24px] border-[3px] border-white/15 bg-white/5 p-4" style={{ height: "min(62dvh, 760px)" }}>
              {busy && (
                <motion.div
                  aria-hidden
                  className="pointer-events-none absolute inset-y-0 z-10 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent"
                  initial={{ left: "-40%" }}
                  animate={{ left: "120%" }}
                  transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
                />
              )}
              {done > 0 && (
                <motion.div
                  key={done}
                  aria-hidden
                  className="pointer-events-none absolute right-6 top-6 z-20 rounded-full border-[3px] border-ink bg-acid px-4 py-2 font-grotesk text-lg font-extrabold uppercase text-ink shadow-[4px_4px_0_#141019]"
                  initial={{ scale: 0, rotate: -30, opacity: 0 }}
                  animate={{ scale: [0, 1.2, 1, 1, 0.8], rotate: [-30, 6, -4, -4, 0], opacity: [0, 1, 1, 1, 0] }}
                  transition={{ duration: 2, times: [0, 0.15, 0.25, 0.85, 1] }}
                >
                  ✓ Done!
                </motion.div>
              )}
              <motion.div className="h-full w-full" animate={{ scale: busy ? 0.97 : 1 }} transition={{ type: "spring", stiffness: 300, damping: 20 }}>
                <StaticContext.Provider value={true}>
                  <ScaledFrame width={size.w} height={size.h} className="h-full w-full">
                    <div data-testid="share-preview" className="overflow-hidden rounded-[2px]">
                      {available[kind] ? <div className="flex h-full items-center justify-center p-20 text-center text-5xl" style={{ width: size.w, height: size.h, background: "#221a2b" }}>{available[kind]}</div> : card}
                    </div>
                  </ScaledFrame>
                </StaticContext.Provider>
              </motion.div>
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              <StickerButton tone="pink" disabled={busy || !!available[kind]} onClick={() => setStudio(storyTarget())} data-testid="open-studio">
                ▶ Photo or animation
              </StickerButton>
              <StickerButton tone="acid" disabled={busy || !!available[kind]} onClick={() => run(async (b) => (downloadBlob(b, filename), "Downloaded."))} data-testid="download-png">
                ⤓ Download PNG
              </StickerButton>
              <StickerButton
                tone="cream"
                disabled={busy || !!available[kind]}
                onClick={() =>
                  run(async (b) => {
                    const r = await shareBlob(b, filename, "My Instagram year, unwrapped with Scrollback");
                    return r === "shared" ? "Shared." : r === "downloaded" ? "Sharing isn't supported here, so we downloaded it instead." : "Share cancelled.";
                  })
                }
              >
                ⤴ Share
              </StickerButton>
              {canCopyImage() && (
                <StickerButton tone="cream" disabled={busy || !!available[kind]} onClick={() => run(async (b) => ((await copyBlob(b)) ? "Copied to clipboard." : "Your browser blocked clipboard access."))}>
                  ⧉ Copy image
                </StickerButton>
              )}
            </div>
            <p className="mt-3 flex min-h-6 items-center gap-2 text-sm text-white/80" role="status" aria-live="polite">
              {ok && !busy && (
                <motion.span
                  key={done}
                  aria-hidden
                  className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-acid text-xs font-black text-ink"
                  initial={{ scale: 0, rotate: -90 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: "spring", stiffness: 400, damping: 12 }}
                >
                  ✓
                </motion.span>
              )}
              {status}
            </p>
            <p className="text-xs text-white/50">Images are created on your device. Nothing is uploaded, and no link to your data is ever created.</p>
          </div>
        </section>

        {/* Controls */}
        <section aria-label="Card settings" className="order-2 flex flex-col gap-5 lg:order-1">
          <div>
            <h1 className="poster text-[clamp(2.8rem,7vw,5.5rem)]">Share your year</h1>
            <p className="mt-2 max-w-xl text-white/75">Pick a card, a size and what to show. Message text is never included.</p>
          </div>

          <Panel title="1. Card">
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Card type">
              {(Object.keys(CARD_LABEL) as CardKind[]).map((k) => (
                <Chip key={k} on={kind === k} onClick={() => setKind(k)} disabled={!!available[k] && k !== "slide"} title={available[k] ?? undefined}>
                  {CARD_LABEL[k]}
                </Chip>
              ))}
            </div>
            {kind === "slide" && (
              <label className="mt-3 block text-sm font-semibold">
                Slide
                <select value={activeSlide} onChange={(e) => setSlide(e.target.value as SlideId)} className="mt-1 block w-full rounded-xl border-[3px] border-ink bg-white px-3 py-2 font-semibold text-ink">
                  {slides.map((s) => (
                    <option key={s} value={s}>
                      {SLIDE_TITLES[s]}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {kind === "friendship" && friends.length > 0 && (
              <label className="mt-3 block text-sm font-semibold">
                Friend
                <select value={friendId ?? ""} onChange={(e) => setFriend(e.target.value)} className="mt-1 block w-full rounded-xl border-[3px] border-ink bg-white px-3 py-2 font-semibold text-ink">
                  {friends.slice(0, 40).map((f, i) => (
                    <option key={f.id} value={f.id}>
                      {app.share.hideUsernames ? `Friend #${i + 1}` : f.name} · {f.total.toLocaleString("en-US")} messages
                    </option>
                  ))}
                </select>
              </label>
            )}
            {kind === "roast" && (
              <div className="mt-3 flex flex-col gap-2">
                <div className="flex gap-2">
                  {(["wholesome", "funny", "savage"] as const).map((t) => (
                    <Chip key={t} on={tone === t} onClick={() => setTone(t)}>
                      {t}
                    </Chip>
                  ))}
                </div>
                {roasts.length > 0 && (
                  <select value={roast?.id ?? ""} onChange={(e) => setRoastId(e.target.value)} className="block w-full rounded-xl border-[3px] border-ink bg-white px-3 py-2 font-semibold text-ink" aria-label="Roast">
                    {roasts.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}: {r.stat}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}
          </Panel>

          <Panel title="2. Format">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Format">
              {(Object.keys(FORMATS) as FormatId[]).map((f) => {
                const F = FORMATS[f];
                const r = F.w / F.h;
                return (
                  <button
                    key={f}
                    type="button"
                    role="radio"
                    aria-checked={format === f}
                    onClick={() => setFormat(f)}
                    className={`flex flex-col items-center gap-2 rounded-2xl border-[3px] p-3 text-center transition ${format === f ? "border-acid bg-acid/15" : "border-white/20 hover:border-white/50"}`}
                  >
                    <span className="flex h-14 items-center">
                      <span className="block rounded-[4px] border-2 border-current" style={{ height: r < 1 ? 56 : 56 / r, width: r < 1 ? 56 * r : 56 }} />
                    </span>
                    <span className="font-grotesk text-sm font-extrabold uppercase">{F.label}</span>
                    <span className="text-[11px] text-white/60">
                      {F.w}×{F.h}
                    </span>
                  </button>
                );
              })}
            </div>
          </Panel>

          {themable && (
            <Panel title="3. Colours">
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Colour theme">
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-checked={themeId === t.id}
                    aria-label={t.name}
                    title={t.name}
                    onClick={() => setThemeId(t.id)}
                    className={`h-11 w-11 rounded-full border-[3px] transition ${themeId === t.id ? "scale-110 border-white" : "border-white/25"}`}
                    style={{ background: `linear-gradient(135deg, ${t.bg} 55%, ${t.accent} 55%)` }}
                  />
                ))}
              </div>
            </Panel>
          )}

          <Panel title="4. Privacy & details">
            <label className="block text-sm font-semibold">
              Display name <span className="font-normal text-white/60">(optional)</span>
              <input
                value={app.share.displayName}
                maxLength={28}
                onChange={(e) => setSharePrefs({ displayName: e.target.value })}
                placeholder="e.g. Sam"
                className="mt-1 block w-full rounded-xl border-[3px] border-ink bg-white px-3 py-2 font-semibold text-ink"
              />
            </label>
            <div className="mt-3 divide-y divide-white/10">
              <Toggle id="hide-usernames" label="Hide usernames & names" checked={app.share.hideUsernames} onChange={(v) => setSharePrefs({ hideUsernames: v })} />
              <Toggle id="hide-messages" label="Hide message stats" checked={app.share.hideMessages} onChange={(v) => setSharePrefs({ hideMessages: v })} />
              <Toggle id="hide-screen" label="Hide screen time" checked={app.share.hideScreenTime} onChange={(v) => setSharePrefs({ hideScreenTime: v })} />
              <Toggle id="hide-followers" label="Hide follower counts" checked={app.share.hideFollowers} onChange={(v) => setSharePrefs({ hideFollowers: v })} />
              <Toggle id="hide-photos-share" label="Hide profile photos" checked={app.share.hidePhotos} onChange={(v) => setSharePrefs({ hidePhotos: v })} />
            </div>
          </Panel>

          {kind === "recap" && (
            <Panel title="5. Stats to include">
              <div className="flex flex-wrap gap-2">
                {rows.map((r) => {
                  const on = include ? include.includes(r.label) : true;
                  return (
                    <Chip
                      key={r.label}
                      on={on}
                      onClick={() => {
                        const cur = include ?? rows.map((x) => x.label);
                        setInclude(on ? cur.filter((x) => x !== r.label) : [...cur, r.label]);
                      }}
                    >
                      {on ? "✓ " : ""}
                      {r.label}
                    </Chip>
                  );
                })}
              </div>
            </Panel>
          )}
        </section>
      </main>
      {studio && <ShareStudio key={studio.id} target={studio} onClose={() => setStudio(null)} />}
    </div>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-[24px] border-[3px] border-white/15 bg-white/5 p-5">
      <h2 className="mb-3 font-grotesk text-lg font-extrabold uppercase text-acid">{title}</h2>
      {children}
    </div>
  );
}

function Chip({ on, onClick, children, disabled, title }: { on: boolean; onClick: () => void; children: ReactNode; disabled?: boolean; title?: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`rounded-full border-[3px] px-3.5 py-1.5 font-grotesk text-sm font-bold capitalize transition disabled:cursor-not-allowed disabled:opacity-40 ${on ? "border-ink bg-acid text-ink" : "border-white/25 hover:border-white/60"}`}
    >
      {children}
    </button>
  );
}
