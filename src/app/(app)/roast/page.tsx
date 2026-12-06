import type { Metadata } from "next";
import { RequireData } from "@/components/site";
import { RoastPage } from "@/components/roast";

export const metadata: Metadata = { title: "Roast my Instagram" };

export default function Page() {
  return (
    <RequireData>
      <RoastPage />
    </RequireData>
  );
}
