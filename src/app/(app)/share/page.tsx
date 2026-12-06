import type { Metadata } from "next";
import { RequireData } from "@/components/site";
import { SharePage } from "@/components/share/share-page";

export const metadata: Metadata = { title: "Share" };

export default function Page() {
  return (
    <RequireData>
      <SharePage />
    </RequireData>
  );
}
