"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { buildSlides, type SlideId } from "@/lib/story";
import { useStoryData } from "@/lib/use-story";
import { C, Checker, Flower, Grain, Ribbon, Starburst, Waves } from "./graphics/art";
import { StoryViewer } from "./story/viewer";
import { AmbientGlow } from "./story/ambient";
import { usePrefetchProfiles } from "./profile-photos";
import { ShareStudio } from "./share/studio";
import { wrappedTarget } from "./share/targets";
import { Wordmark, DemoBadge } from "./ui";

function OutroButton({ children, onClick, bg = "#fff" }: { children: React.ReactNode; onClick: () => void; bg?: string }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="w-full rounded-[30px] border-[6px] border-ink py-[26px] font-grotesk text-[46px] font-extrabold uppercase text-ink shadow-[10px_10px_0_#141019] transition active:translate-x-[6px] active:translate-y-[6px] active:shadow-none"
      style={{ background: bg }}
    >
      {children}
    </button>
  );
}

export function WrappedExperience() {
  const data = useStoryData();
  const router = useRouter();
  const [sharing, setSharing] = useState<SlideId | null>(null);
  const [glow, setGlow] = useState<string | null>(null);
  const onSlideChange = useCallback((_: string, bg: string) => setGlow(bg), []);
  const slides = useMemo(() => (data ? buildSlides(data) : []), [data]);
  usePrefetchProfiles(data);
  if (!data) return null;

  const outro = (
    <div className="grid grid-cols-2 gap-[26px]">
      <div className="col-span-2">
        <OutroButton bg={C.pink} onClick={() => setSharing("recap")}>
          ⤴ Share my Wrapped
        </OutroButton>
      </div>
      <OutroButton onClick={() => router.push("/share")}>All share cards</OutroButton>
      <OutroButton bg={C.lav} onClick={() => router.push("/dashboard")}>
        Explore my stats
      </OutroButton>
      <OutroButton bg={C.cream} onClick={() => router.push("/friendship")}>
        Friendship Wrapped
      </OutroButton>
      <OutroButton bg={C.tang} onClick={() => router.push("/roast")}>
        Roast my Instagram
      </OutroButton>
    </div>
  );

  return (
    <main id="main" className="relative flex h-dvh flex-col overflow-hidden bg-ink text-white">
      <AmbientGlow color={glow} />
      <Grain />
      {/* Complementary artwork around the story on large screens */}
      <div className="pointer-events-none absolute inset-0 hidden lg:block" aria-hidden>
        <Ribbon className="absolute -left-40 top-16 w-[520px]" variant={0} />
        <Flower className="absolute -bottom-24 -left-16 w-[320px] animate-spin-slow" />
        <Checker className="absolute -right-16 top-24 h-64 w-64 rotate-12" cols={6} rows={6} />
        <Waves className="absolute -right-24 bottom-0 h-72 w-[560px] opacity-70" />
        <Starburst className="absolute right-[18%] top-[8%] h-24 w-24 animate-spin-slow" fill={C.pink} points={12} inner={0.6} />
      </div>
      <div className="relative z-20 hidden items-center justify-between px-8 pt-5 lg:flex">
        <Wordmark />
        <div className="flex items-center gap-4">
          {data.demo && <DemoBadge />}
          <Link href="/dashboard" className="font-grotesk font-bold uppercase hover:text-acid">
            Stats
          </Link>
          <Link href="/share" className="font-grotesk font-bold uppercase hover:text-acid">
            Share
          </Link>
        </div>
      </div>
      <div className="relative z-10 flex min-h-0 flex-1 items-center justify-center p-2 sm:p-4 lg:pb-6">
        <div className="relative h-full w-full max-w-[calc((100dvh-24px)*9/16)] lg:max-w-[calc((100dvh-110px)*9/16)]">
          <StoryViewer slides={slides} data={data} onClose={() => router.push("/dashboard")} onShare={(id) => setSharing(id as SlideId)}
            externalPause={!!sharing}
            outroActions={outro}
            onSlideChange={onSlideChange}
          />
        </div>
      </div>
      {sharing && <ShareStudio key={sharing} target={wrappedTarget(sharing, data)} onClose={() => setSharing(null)} />}
      <div className="relative z-20 hidden pb-4 text-center text-xs text-white/50 lg:block">
        ← → to navigate · Space to pause · Hold to pause · {slides.length} slides, built from your data
      </div>
    </main>
  );
}
