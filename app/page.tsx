import { cookies } from "next/headers";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { getCurrentUserFromCookieStore } from "@/lib/auth/current-user";
import { getUserAlbums } from "@/lib/albums/library";
import { getUserPhotoCount, getRecentPhotos } from "@/lib/home/queries";
import { getMemoryDashboard } from "@/lib/memory/dashboard";
import { HomeHero } from "@/components/home/home-hero";
import { HomeStats } from "@/components/home/home-stats";
import { HomeQuickActions } from "@/components/home/home-quick-actions";
import { HomeRecentPhotos, HomeRecentPhotosSkeleton } from "@/components/home/home-recent-photos";
import { LandingPage } from "@/components/home/landing-page";
import { AppShell } from "@/components/layout/app-shell";

async function AuthenticatedContent({
  userId,
  storageUsed,
  storageLimit,
}: {
  userId: string;
  storageUsed: string;
  storageLimit: string;
}) {
  const [albums, photoCount, recentPhotos] = await Promise.all([
    getUserAlbums(prisma, userId).catch(() => []),
    getUserPhotoCount(prisma, userId).catch(() => 0),
    getRecentPhotos(prisma, userId, 12).catch(() => []),
  ]);

  return (
    <>
      <section>
        <HomeStats
          albumCount={albums.length}
          photoCount={photoCount}
          storageUsed={storageUsed}
          storageLimit={storageLimit}
        />
      </section>

      <section>
        <HomeQuickActions />
      </section>

      <section>
        <HomeRecentPhotos photos={recentPhotos} />
      </section>
    </>
  );
}

export default async function HomePage() {
  const user = await getCurrentUserFromCookieStore(await cookies());
  if (!user) return <LandingPage />;

  const memoryDashboard = await getMemoryDashboard(prisma, user.id).catch(() => ({
    onThisDay: { title: "今天的回忆", items: [] },
    childReports: [],
    annualHighlights: [],
  }));

  return (
    <AppShell>
      <main className="overflow-x-hidden px-4 pb-8 pt-5 sm:px-6 sm:py-10 lg:px-12 lg:py-12">
        <div className="space-y-8 sm:space-y-14">
          <HomeHero user={user} memorySpotlight={memoryDashboard.onThisDay} />

          <Suspense fallback={<HomeRecentPhotosSkeleton />}>
            <AuthenticatedContent
              userId={user.id}
              storageUsed={user.storageUsed}
              storageLimit={user.storageLimit}
            />
          </Suspense>
        </div>
      </main>
    </AppShell>
  );
}
