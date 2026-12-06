import type { Metadata } from "next";
import { DemoLauncher } from "@/components/demo";

export const metadata: Metadata = {
  title: "Try the demo",
  description: "Experience the full Scrollback Wrapped with a fictional Instagram export — no data of your own needed.",
  alternates: { canonical: "/demo" },
};

export default function Page() {
  return <DemoLauncher />;
}
