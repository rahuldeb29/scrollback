import type { Metadata } from "next";
import { ProfileDebugger } from "@/components/profile-debug";

// Personal results pages: never indexed, never cached by search engines.
export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export default function PrivateLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ProfileDebugger />
    </>
  );
}
