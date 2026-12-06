import type { Metadata } from "next";
import { RequireData } from "@/components/site";
import { MemePersonality } from "@/components/meme";

export const metadata: Metadata = { title: "Meme Personality" };

export default function Page() {
  return (
    <RequireData>
      <MemePersonality />
    </RequireData>
  );
}
