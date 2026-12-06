import type { Metadata } from "next";
import { ImportPage } from "@/components/import/import-page";

export const metadata: Metadata = {
  title: "Import your Instagram data",
  description: "Step-by-step guide to exporting your Instagram data as JSON, then import the ZIP or pick it from Google Drive. Processed privately in your browser.",
  alternates: { canonical: "/import" },
};

export default function Page() {
  return <ImportPage />;
}
