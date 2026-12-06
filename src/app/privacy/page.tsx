import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteNav } from "@/components/site";
import { Lock, Starburst } from "@/components/graphics/art";
import { DISCLAIMER } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy",
  description: "How Scrollback handles your Instagram export: processed in your browser, never uploaded, never stored on a server.",
  alternates: { canonical: "/privacy" },
};

const SECTIONS: { h: string; body: React.ReactNode }[] = [
  {
    h: "The short version",
    body: (
      <ul>
        <li>Your Instagram export is read and analysed <b>inside your browser</b>, in a background worker.</li>
        <li>Scrollback has <b>no backend that receives your archive</b>. Your files, messages and stats are never uploaded to us.</li>
        <li>We never ask for your Instagram password and we never scrape Instagram.</li>
        <li>Nothing is saved after you close the tab, unless you switch on “Remember on this device”.</li>
        <li>Share images are created on your device and only leave it if you choose to share or download them.</li>
      </ul>
    ),
  },
  {
    h: "What we process",
    body: (
      <>
        <p>
          Only the files you choose: the ZIP (or JSON files) from Instagram&apos;s “Download your information” export. From it, Scrollback reads timestamps and counts: likes, comments, saved posts, watched videos,
          followers and following, your own posts and stories, and message metadata (who sent a message, when, word and emoji counts, shares, media and reactions).
        </p>
        <p>
          Message text is used only to count words, emoji and most-used words. Those are shown only on your dashboard (hidden by default) and are never placed on share images. Message text is never rendered as HTML and never sent anywhere,
          including to AI services.
        </p>
      </>
    ),
  },
  {
    h: "Where it is stored",
    body: (
      <>
        <p>
          By default, processed data lives only in this tab&apos;s memory. Reloading or closing the tab removes it.
        </p>
        <p>
          If you tick <b>Remember on this device</b>, the processed (not raw) data is stored in your browser&apos;s IndexedDB on this device only. Untick it, or use <b>Clear my data</b> in the footer or dashboard, and it is deleted
          immediately. A few non-personal UI preferences (such as which guide steps you&apos;ve ticked) are kept in localStorage; Clear my data removes those too.
        </p>
      </>
    ),
  },
  {
    h: "Google Drive (optional)",
    body: (
      <p>
        If you import from Google Drive, Google&apos;s own sign-in and file picker run in a popup. We request only the <code>drive.file</code> scope, which lets Scrollback open the single file you pick and nothing else in your Drive. The file
        is downloaded straight from Google to your browser. The access token stays in memory, is revoked after the download and is never stored or sent to us.
      </p>
    ),
  },
  {
    h: "Analytics, logs and cookies",
    body: (
      <p>
        Scrollback sets no tracking cookies and includes no third-party analytics. Our hosting provider may keep standard request logs (such as IP address and the page requested) for security and reliability. Those logs never contain your
        Instagram data, because your data is never sent to the server. URLs never contain personal data.
      </p>
    ),
  },
  {
    h: "Sharing",
    body: (
      <p>
        Nothing is shared automatically and there are no public links to your results. Share cards can hide usernames, message stats, screen time and follower counts before you export them. Demo data is always labelled as demo.
      </p>
    ),
  },
  {
    h: "Accuracy",
    body: (
      <p>
        Every number comes from your export. When Instagram doesn&apos;t include something, Scrollback says it&apos;s unavailable rather than showing zero. Some numbers are estimates (for example, yearly video projections from a short
        viewing-history sample) and are labelled that way. Screen time is only what you type in yourself.
      </p>
    ),
  },
  {
    h: "Not affiliated",
    body: <p>{DISCLAIMER}</p>,
  },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-dvh bg-cream text-ink">
      <SiteNav cream />
      <main id="main" className="relative mx-auto max-w-4xl overflow-hidden px-6 pb-24 pt-12">
        <Starburst className="pointer-events-none absolute -right-10 top-6 h-40 w-40 md:h-56 md:w-56" fill="#E5FF32" points={14} inner={0.6}>
          <Lock className="w-14 md:w-20" fill="#141019" />
        </Starburst>
        <p className="label-caps">Privacy policy · Last updated December 2026</p>
        <h1 className="poster mt-2 text-[clamp(3.2rem,10vw,7rem)]">
          Your DMs are none
          <br />
          of our business.
        </h1>
        <div className="mt-10 flex flex-col gap-8">
          {SECTIONS.map((s) => (
            <section key={s.h} className="rounded-[26px] border-[4px] border-ink bg-white p-6 shadow-[8px_8px_0_#141019] [&_li]:ml-5 [&_li]:list-disc [&_li]:py-0.5 [&_p+p]:mt-3 [&_code]:rounded [&_code]:bg-lav [&_code]:px-1">
              <h2 className="grotesk text-2xl md:text-3xl">{s.h}</h2>
              <div className="mt-3 text-base leading-relaxed md:text-lg">{s.body}</div>
            </section>
          ))}
        </div>
        <p className="mt-10">
          Questions? See the <Link href="/faq" className="font-bold underline underline-offset-4">FAQ</Link>, or <Link href="/import" className="font-bold underline underline-offset-4">import your data</Link>.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
