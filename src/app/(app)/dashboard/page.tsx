import type { Metadata } from "next";
import { RequireData } from "@/components/site";
import { Dashboard } from "@/components/dashboard";

export const metadata: Metadata = { title: "Your stats" };

export default function Page() {
  return (
    <RequireData>
      <Dashboard />
    </RequireData>
  );
}
