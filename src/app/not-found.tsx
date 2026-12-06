import type { Metadata } from "next";
import { SiteFooter, SiteNav } from "@/components/site";
import { Starburst } from "@/components/graphics/art";
import { StickerLink } from "@/components/ui";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col bg-pink text-ink">
      <SiteNav />
      <main id="main" className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-6 py-20 text-center">
        <Starburst className="h-40 w-40 animate-spin-slow md:h-52 md:w-52" fill="#E5FF32" points={16} inner={0.65}>
          <span className="poster text-6xl md:text-7xl">404</span>
        </Starburst>
        <h1 className="poster mt-8 text-[clamp(3rem,10vw,7rem)]">You scrolled too far.</h1>
        <p className="mt-4 max-w-md text-lg font-medium">This page doesn&apos;t exist. Even the algorithm couldn&apos;t find it.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-4">
          <StickerLink href="/" tone="ink" arrow>
            Back home
          </StickerLink>
          <StickerLink href="/import" tone="acid">
            Unwrap my year
          </StickerLink>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
