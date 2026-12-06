import type { Metadata } from "next";
import { SiteFooter, SiteNav } from "@/components/site";
import { FaqList } from "@/components/landing";
import { StickerLink } from "@/components/ui";
import { FAQ } from "@/lib/faq";

export const metadata: Metadata = {
  title: "FAQ",
  description: "How to get your Instagram data export, what Scrollback can calculate, and how your privacy is protected.",
  alternates: { canonical: "/faq" },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
};

export default function FaqPage() {
  return (
    <div className="min-h-dvh bg-violet text-white">
      <SiteNav />
      <main id="main" className="mx-auto max-w-4xl px-6 pb-24 pt-12">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
        <p className="label-caps text-acid">Questions, answered</p>
        <h1 className="poster mt-2 text-[clamp(3.4rem,11vw,8rem)]">FAQ</h1>
        <div className="mt-10">
          <FaqList dark />
        </div>
        <div className="mt-12 flex flex-wrap gap-4">
          <StickerLink href="/import" tone="acid" arrow size="lg">
            Unwrap my year
          </StickerLink>
          <StickerLink href="/demo" tone="pink" size="lg">
            Try the demo
          </StickerLink>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
