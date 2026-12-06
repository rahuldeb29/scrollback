import type { Metadata } from "next";
import { RequireData } from "@/components/site";
import { FriendshipExperience } from "@/components/friendship/experience";

export const metadata: Metadata = { title: "Friendship Wrapped" };

export default function Page() {
  return (
    <RequireData>
      <FriendshipExperience />
    </RequireData>
  );
}
