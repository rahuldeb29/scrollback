import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Bricolage_Grotesque, Inter } from "next/font/google";
import { AppShell } from "@/components/app-shell";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const barlow = Barlow_Condensed({
  variable: "--font-barlow",
  subsets: ["latin"],
  weight: ["700", "800", "900"],
  style: ["normal", "italic"],
  display: "swap",
});
const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: ["500", "700", "800"],
  display: "swap",
});
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Scrollback 2026 — Your year. Unfiltered.", template: "%s · Scrollback 2026" },
  description: "An unofficial Instagram Wrapped. Import your own Instagram data export and get an animated, shareable recap of your year — processed privately in your browser.",
  applicationName: "Scrollback",
  openGraph: {
    type: "website",
    siteName: "Scrollback",
    title: "Scrollback 2026 — Your year. Unfiltered.",
    description: "A whole year of just one more reel. Get your unofficial Instagram Wrapped — privately, in your browser.",
    url: "/",
  },
  twitter: { card: "summary_large_image", title: "Scrollback 2026 — Your year. Unfiltered.", description: "An unofficial Instagram Wrapped, processed privately in your browser." },
};

export const viewport: Viewport = {
  themeColor: "#141019",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${barlow.variable} ${bricolage.variable} ${inter.variable} antialiased`}>
      <body className="min-h-dvh">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-acid focus:px-4 focus:py-2 focus:text-ink">
          Skip to content
        </a>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
