"use client";
import { MotionConfig } from "motion/react";
import { useEffect } from "react";
import { hydrate } from "@/lib/store";

export function AppShell({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    void hydrate();
    // Lets end-to-end tests wait until the page is interactive.
    document.documentElement.dataset.hydrated = "true";
  }, []);
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
