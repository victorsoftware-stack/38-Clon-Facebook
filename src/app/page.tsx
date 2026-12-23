import { getCurrentUser } from "@/lib/auth";
import { getFeedPosts, getSuggestedUsers } from "@/lib/queries";
import { FeedClient } from "@/components/FeedClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();
  let initialPosts: Awaited<ReturnType<typeof getFeedPosts>>["items"] = [];
  let initialCursor: string | null = null;
  let suggestions: Awaited<ReturnType<typeof getSuggestedUsers>> = [];

  try {
    const [feed, suggested] = await Promise.all([
      getFeedPosts({
        viewerId: user?.id ?? null,
        viewerRole: user?.role ?? null,
        tab: "all",
      }),
      getSuggestedUsers(user?.id ?? null, 5),
    ]);
    initialPosts = feed.items;
    initialCursor = feed.nextCursor;
    suggestions = suggested;
  } catch {
    // Graceful fallback when DATABASE_URL is not yet seeded during first boot
  }

  return (
    <FeedClient
      initialPosts={initialPosts}
      initialCursor={initialCursor}
      suggestions={suggestions}
    />
  );
}
