import type { Metadata } from "next";
import { Processing } from "@/components/processing";

export const metadata: Metadata = { title: "Processing" };

export default function Page() {
  return <Processing />;
}
