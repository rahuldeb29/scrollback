import type { Metadata } from "next";
import { RequireData } from "@/components/site";
import { WrappedExperience } from "@/components/wrapped";

export const metadata: Metadata = { title: "Your Wrapped" };

export default function Page() {
  return (
    <RequireData>
      <WrappedExperience />
    </RequireData>
  );
}
