"use client";
/**
 * Wrapped story slides. Each slide is an individually composed 1080×1920
 * poster. Values always come from computed Stats — no hardcoded numbers.
 */
import type { ReactNode } from "react";
import type { StoryData, SlideId } from "@/lib/story";
import { hideName, novelCompare } from "@/lib/story";
import { keyToDate } from "@/lib/analytics/dates";
import { personRef } from "@/lib/avatars/service";
import { InstagramLogo } from "../graphics/instagram-logo";
import { Bookmark, C, CameraSticker, Checker, ChromeBlob, People, ReelCards, Ribbon, Sparkle, Starburst, Squiggle } from "../graphics/art";
import { ArchetypeCritter } from "../graphics/critters";
import { Portrait } from "../graphics/portrait";
import { Counter, Float, Pop, RevealLines, Rise, Spin, fmt } from "./primitives";
import { Shell } from "./shell";
import { Activity, AfterHours, Bestie, Creators, Emoji, Favourite, Intro, Likes, Meme, MemeCard, Recap, recapRows, Reels, Time, Top5 } from "./scenes";

type SlideProps = { d: StoryData; actions?: ReactNode };

// ───────────────────────────── Shell ─────────────────────────────

function Initials({ name, size, ring = C.ink }: { name: string; size: number; ring?: string }) {
  const clean = name.replace(/^@/, "");
  const first = (w: string) => w.match(/[\p{L}\p{N}]/u)?.[0] ?? "";
  const parts = clean.split(/[\s._]+/).map(first).filter(Boolean);
  const letters = ((parts[0] ?? "?") + (parts[1] ?? "")).toUpperCase();
  let h = 0;
  for (const ch of clean) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const pairs = [[C.pink, C.violet], [C.acid, C.tang], [C.lav, C.volt], [C.tang, C.pink], [C.volt, C.acid], [C.violet, C.lav]];
  const [a, b] = pairs[h % pairs.length];
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-full font-grotesk font-extrabold text-ink"
      style={{ width: size, height: size, background: `linear-gradient(135deg, ${a}, ${b})`, border: `${Math.max(4, size / 22)}px solid ${ring}`, fontSize: size * 0.38 }}
      aria-hidden
    >
      {letters}
    </div>
  );
}

const statusNote = (status: string, note?: string) => (status === "estimated" || status === "partial" ? note : undefined);

// ───────────────────────────── 2. Rewind ─────────────────────────────

function Rewind({ d }: SlideProps) {
  return (
    <Shell bg={C.pink} d={d} label={`${d.year} recap`}>
      <Pop className="absolute left-1/2 top-[300px] h-[860px] w-[860px] -translate-x-1/2">
        <Spin className="absolute inset-0" dur={30}>
          <Starburst className="h-full w-full" points={18} inner={0.68} fill={C.acid} />
        </Spin>
        <div className="absolute inset-[190px] flex items-center justify-center">
          <CameraSticker className="h-full w-full drop-shadow-[10px_10px_0_#141019]" />
        </div>
      </Pop>
      <RevealLines className="absolute bottom-[260px] left-[80px]" lineClassName="grotesk text-[120px]" lines={["Let's rewind", "your year on", "Instagram."]} delay={0.4} />
      {/* Official glyph, static and secondary to the headline (brand guidelines). */}
      <div className="absolute bottom-[650px] left-[80px] flex h-[96px] w-[96px] items-center justify-center rounded-[28px] border-[4px] border-ink bg-white shadow-[6px_6px_0_#141019]">
        <InstagramLogo size={62} variant="gradient" decorative />
      </div>
      <Ribbon className="absolute -bottom-[420px] -right-[380px] w-[760px] -rotate-12" variant={2} />
    </Shell>
  );
}

// ───────────────────────────── 13. Collector ─────────────────────────────

function Collector({ d }: SlideProps) {
  const v = d.stats.content.saved.value ?? 0;
  const col = d.stats.content.collections.value;
  return (
    <Shell bg={C.acid} d={d} label="The collector" footnote={d.stats.content.saved.note}>
      <Ribbon className="absolute -right-[200px] -top-[120px] w-[700px] rotate-[160deg]" variant={2} />
      <Pop delay={0.2} rotate={-10} className="absolute left-[120px] top-[270px] w-[420px]">
        <Bookmark className="w-full" />
      </Pop>
      <Rise delay={0.5} className="absolute left-[80px] top-[860px]">
        <div className="stat text-[300px]">
          <Counter value={v} />
        </div>
        <div className="grotesk text-[130px]">posts saved</div>
      </Rise>
      <Rise delay={0.9} className="absolute bottom-[220px] left-[80px] font-grotesk text-[56px] font-bold leading-[1.1]">
        For later.
        <br />
        Whenever later is.
        {col ? <span className="mt-4 block font-sans text-[34px] font-medium">Organised into {col} collections, though.</span> : null}
      </Rise>
      <Ribbon className="absolute -bottom-[260px] -right-[200px] w-[760px] -rotate-12" variant={0} />
    </Shell>
  );
}

// ───────────────────────────── 14. Main character ─────────────────────────────

function Polaroid({ grad, rot, className, children }: { grad: string; rot: number; className: string; children?: ReactNode }) {
  return (
    <div className={`absolute border-[5px] border-ink bg-white p-[18px] pb-[70px] shadow-[14px_14px_0_#141019] ${className}`} style={{ transform: `rotate(${rot}deg)` }}>
      <div className="relative h-full w-full overflow-hidden" style={{ background: grad }}>
        {children}
      </div>
    </div>
  );
}

function MainCharacter({ d }: SlideProps) {
  const c = d.stats.content;
  const items = [
    { label: "Posts", m: c.posts },
    { label: "Stories", m: c.stories },
    { label: "Reels", m: c.reels },
  ];
  return (
    <Shell bg={C.lav} d={d} label="Main character energy">
      <Rise delay={0.1} className="absolute inset-0">
        <Polaroid className="left-[80px] top-[330px] h-[560px] w-[440px]" rot={-8} grad={`linear-gradient(180deg, ${C.tang}, ${C.pink} 55%, ${C.violet})`}>
          <div className="absolute bottom-[80px] left-1/2 h-[180px] w-[180px] -translate-x-1/2 rounded-full bg-acid" />
          <div className="absolute inset-x-0 bottom-0 h-[110px] bg-ink" />
        </Polaroid>
        <Polaroid className="left-[430px] top-[260px] h-[600px] w-[460px]" rot={7} grad={`linear-gradient(160deg, #6BD3FF, ${C.volt})`}>
          <svg viewBox="0 0 100 120" className="absolute inset-0 h-full w-full" preserveAspectRatio="none">
            <path d="M50 120 L52 40 M52 40 C 40 30 30 34 22 40 M52 40 C 60 28 74 30 82 38 M52 40 C 48 26 40 20 30 22 M52 40 C 58 24 68 18 78 22" stroke="#141019" strokeWidth="3" fill="none" />
          </svg>
        </Polaroid>
        <Polaroid className="left-[260px] top-[760px] h-[440px] w-[560px]" rot={-3} grad={`linear-gradient(120deg, ${C.acid}, ${C.lav})`}>
          <Checker className="absolute inset-0 h-full w-full opacity-70" a={C.violet} b="transparent" cols={7} rows={5} />
        </Polaroid>
      </Rise>
      <Sparkle fill={C.acid} className="absolute right-[90px] top-[860px] w-[120px]" />
      <Rise delay={0.6} className="absolute inset-x-[80px] bottom-[200px] flex items-end">
        {items.map((it, i) => (
          <div key={it.label} className={`flex-1 ${i ? "border-l-[5px] border-ink pl-[40px]" : ""}`}>
            <div className="stat text-[150px]">{it.m.value === null ? "—" : <Counter value={it.m.value} />}</div>
            <div className="font-grotesk text-[44px] font-bold">{it.label}</div>
          </div>
        ))}
      </Rise>
    </Shell>
  );
}

// ───────────────────────────── 15. Social ─────────────────────────────

function Social({ d }: SlideProps) {
  const s = d.stats.social;
  const rows = [
    { label: "Followers", m: s.followers },
    { label: "Following", m: s.following },
    { label: "Mutuals", m: s.mutuals },
  ].filter((r) => r.m.value !== null);
  return (
    <Shell bg={C.tang} d={d} label="Your social circle" footnote="Snapshot when your export was created.">
      <Checker className="absolute -bottom-[460px] -right-[240px] h-[1000px] w-[700px] -rotate-6" a={C.ink} b={C.acid} cols={5} rows={8} warp={0.3} />
      <Pop delay={0.15} className="absolute left-[80px] top-[260px] w-[620px]">
        <People className="w-full" />
      </Pop>
      <div className="absolute left-[80px] top-[760px] flex flex-col gap-[40px]">
        {rows.map((r, i) => (
          <Rise key={r.label} delay={0.4 + i * 0.15}>
            <div className="stat text-[170px]">
              <Counter value={r.m.value as number} />
            </div>
            <div className="font-grotesk text-[52px] font-bold leading-none">{r.label}</div>
          </Rise>
        ))}
      </div>
    </Shell>
  );
}

// ───────────────────────────── 16. Reel dealer ─────────────────────────────

function Dealer({ d }: SlideProps) {
  const r = d.stats.reels;
  const top = r.topReelRecipient.value;
  const sender = d.prefs.hideMessages ? null : r.topReelSender.value;
  const n = r.reelsShared.value ?? 0;
  return (
    <Shell bg={C.ink} fg="#fff" d={d} label="The reel dealer" footnote="Counts shares whose link is identifiable as a reel.">
      <Checker className="absolute -left-[200px] top-[160px] h-[620px] w-[620px] opacity-90" a={C.pink} b={C.ink} cols={6} rows={6} />
      <Float className="absolute right-[60px] top-[220px] w-[560px]" amp={16}>
        <ReelCards className="w-full" />
      </Float>
      {sender && (
        <Rise delay={1.4} className="absolute left-[90px] top-[250px] -rotate-6">
          <Portrait who={personRef(sender.name)} size={250} frame="polaroid" hidden={d.prefs.hidePhotos || d.prefs.hideUsernames} rank={2} caption={hideName(sender.name, d.prefs, "Your supplier")} reveal delay={1.5} />
          <div className="mt-[26px] w-[300px] rounded-full bg-acid px-[22px] py-[8px] text-center font-grotesk text-[30px] font-extrabold uppercase text-ink">
            Sent you {fmt(sender.count)}
          </div>
        </Rise>
      )}
      <Rise delay={0.4} className="absolute left-[80px] top-[800px]">
        <div className="font-grotesk text-[60px] font-bold">You shared</div>
        <div className="stat text-[280px] text-acid">
          <Counter value={n} />
        </div>
        <div className="grotesk text-[110px]">reels in DMs</div>
      </Rise>
      {top && (
        <Rise delay={0.9} className="absolute bottom-[220px] left-[80px] right-[80px] rounded-[30px] border-[5px] border-acid p-[36px]">
          <div className="flex items-center gap-[24px]">
            <Portrait who={personRef(top.name)} size={120} frame="sticker" hidden={d.prefs.hidePhotos || d.prefs.hideUsernames} rank={1} reveal delay={1} />
            <div className="min-w-0">
              <div className="font-grotesk text-[40px] font-bold uppercase text-acid">Top customer</div>
              <div className="truncate font-grotesk text-[76px] font-extrabold">{hideName(top.name, d.prefs, "Your #1 friend")}</div>
            </div>
          </div>
          <div className="font-sans text-[38px]">received {fmt(top.count)} of them. They don&apos;t need Explore. They have you.</div>
        </Rise>
      )}
    </Shell>
  );
}

// ───────────────────────────── 17. Yapper ─────────────────────────────

function Yapper({ d }: SlideProps) {
  const w = d.stats.messages.words.value ?? 0;
  const sent = d.stats.messages.sent.value ?? 0;
  return (
    <Shell bg={C.cream} d={d} label="The yapper">
      <div className="absolute right-[60px] top-[220px] flex flex-col items-end gap-[24px]">
        {["omg", "wait", "no because", "LMAO", "ok but", "brb"].map((t, i) => (
          <Rise key={t} delay={0.1 * i} y={40}>
            <div className={`rounded-[40px] border-[5px] border-ink px-[36px] py-[14px] font-grotesk text-[48px] font-extrabold ${i % 2 ? "rounded-br-[8px] bg-acid" : "rounded-bl-[8px] bg-pink"}`} style={{ transform: `rotate(${(i % 3) * 3 - 3}deg)`, marginRight: (i % 3) * 60 }}>
              {t}
            </div>
          </Rise>
        ))}
      </div>
      <Rise delay={0.5} className="absolute left-[80px] top-[1010px]">
        <div className="stat text-[250px]">
          <Counter value={w} />
        </div>
        <div className="grotesk text-[120px]">words typed</div>
      </Rise>
      <Rise delay={0.9} className="absolute bottom-[220px] left-[80px] max-w-[880px] font-grotesk text-[54px] font-bold leading-[1.08]">
        {novelCompare(w)} <span className="font-sans text-[38px] font-medium">Across {fmt(sent)} messages you sent.</span>
      </Rise>
      <Squiggle className="absolute left-[80px] top-[930px] w-[200px]" />
    </Shell>
  );
}

// ───────────────────────────── 19. Archetype ─────────────────────────────

function Archetype({ d }: SlideProps) {
  const a = d.personality?.archetype;
  if (!a) return null;
  const p = a.profile;
  const dark = p.bg === C.ink || p.bg === C.volt || p.bg === C.violet;
  return (
    <Shell bg={p.bg} fg={dark ? "#fff" : C.ink} d={d} label="Your Instagram personality">
      <Sparkle fill={dark ? C.acid : C.ink} className="absolute right-[120px] top-[300px] w-[140px]" />
      <Sparkle fill={dark ? "#fff" : C.ink} className="absolute left-[110px] top-[760px] w-[80px]" />
      <Float className="absolute left-1/2 top-[260px] w-[720px] -translate-x-1/2" amp={18}>
        <ArchetypeCritter id={p.id} className="w-full drop-shadow-[16px_16px_0_rgba(20,16,25,.3)]" />
      </Float>
      <Pop delay={0.3} rotate={-6} className="absolute inset-x-[50px] top-[990px]">
        <div className="mx-auto w-fit max-w-full rounded-[28px] border-[6px] border-ink bg-white px-[44px] py-[16px] text-center text-ink shadow-[12px_12px_0_#141019]" style={{ background: p.body === C.cream ? C.acid : p.body }}>
          <span className="poster block text-[120px] leading-[0.9]">{p.title}</span>
        </div>
      </Pop>
      <Rise delay={0.6} className="absolute inset-x-[90px] top-[1260px]">
        <ul className="flex flex-col gap-[16px] font-grotesk text-[46px] font-bold">
          {p.bullets.map((b) => (
            <li key={b} className="flex items-center gap-[20px]">
              <span className="h-[20px] w-[20px] shrink-0 rounded-full bg-current" />
              {b}
            </li>
          ))}
        </ul>
        <div className="mt-[34px] font-sans text-[34px] font-medium opacity-90">Why: {a.dimension.why}</div>
      </Rise>
    </Shell>
  );
}

// ───────────────────────────── 21. Outro ─────────────────────────────

function Outro({ d, actions }: SlideProps) {
  return (
    <Shell bg={C.acid} d={d}>
      <Checker className="absolute -right-[200px] -top-[200px] h-[640px] w-[640px] rotate-12" a={C.ink} b={C.acid} cols={6} rows={6} />
      <ChromeBlob className="absolute -left-[140px] top-[700px] w-[420px]" />
      <RevealLines className="absolute left-[80px] top-[200px]" lineClassName="poster text-[176px]" lines={["Same", "time", "next", "year?"]} />
      <div className="absolute inset-x-[80px] bottom-[180px]">{actions}</div>
    </Shell>
  );
}

// ───────────────────────────── Registry ─────────────────────────────

export const SLIDE_COMPONENTS: Record<SlideId, (p: SlideProps) => ReactNode> = {
  intro: Intro,
  rewind: Rewind,
  time: Time,
  likes: Likes,
  reels: Reels,
  creators: Creators,
  favourite: Favourite,
  bestie: Bestie,
  top5: Top5,
  emoji: Emoji,
  afterhours: AfterHours,
  activity: Activity,
  collector: Collector,
  maincharacter: MainCharacter,
  social: Social,
  dealer: Dealer,
  yapper: Yapper,
  meme: Meme,
  archetype: Archetype,
  recap: Recap,
  outro: Outro,
};

export const SLIDE_BG: Record<SlideId, string> = {
  intro: C.ink, rewind: C.pink, time: C.acid, likes: C.lav, reels: C.tang, creators: C.violet, favourite: C.ink, bestie: C.cream, top5: C.tang,
  emoji: C.volt, afterhours: C.ink, activity: C.pink, collector: C.acid, maincharacter: C.lav, social: C.tang, dealer: C.ink, yapper: C.cream,
  meme: C.ink, archetype: C.acid, recap: C.ink, outro: C.acid,
};

export function Slide({ id, d, actions }: { id: SlideId; d: StoryData; actions?: ReactNode }) {
  const Comp = SLIDE_COMPONENTS[id];
  return <Comp d={d} actions={actions} />;
}

export { MemeCard, Initials, Shell, statusNote, keyToDate, recapRows };
