import { cookies } from "next/headers";
import { Suspense } from "react";
import { prisma } from "@/lib/db";
import { getCurrentUserFromCookieStore } from "@/lib/auth/current-user";
import { getUserAlbums } from "@/lib/albums/library";
import { getUserPhotoCount, getRecentPhotos } from "@/lib/home/queries";
import { getOnThisDayMemory } from "@/lib/memory/dashboard";
import { HomeHero, HomeMemoryPreview } from "@/components/home/home-hero";
import { HomeStats } from "@/components/home/home-stats";
import { HomeQuickActions } from "@/components/home/home-quick-actions";
import { HomeRecentPhotos, HomeRecentPhotosSkeleton } from "@/components/home/home-recent-photos";
import { LandingPage } from "@/components/home/landing-page";
import { AppShell } from "@/components/layout/app-shell";

async function RecentUploads({ userId }: { userId: string }) {
  const photos = await getRecentPhotos(prisma, userId, 12).catch(() => null);
  if (!photos) {
    return (
      <section className="mx-auto max-w-5xl" aria-labelledby="home-recent-uploads-title">
        <h2 id="home-recent-uploads-title" className="mb-4 text-lg font-bold">最近上传</h2>
        <p className="text-sm text-[var(--muted)]">暂时无法加载最近上传的照片。</p>
      </section>
    );
  }
  return <HomeRecentPhotos photos={photos} />;
}

async function LibraryStats({
  userId,
  storageUsed,
  storageLimit,
}: {
  userId: string;
  storageUsed: string;
  storageLimit: string;
}) {
  const [albums, photoCount] = await Promise.all([
    getUserAlbums(prisma, userId).catch(() => null),
    getUserPhotoCount(prisma, userId).catch(() => null),
  ]);
  if (!albums || photoCount === null) return null;

  return (
    <HomeStats
      albumCount={albums.length}
      photoCount={photoCount}
      storageUsed={storageUsed}
      storageLimit={storageLimit}
    />
  );
}

async function MemorySpotlight({ userId }: { userId: string }) {
  const memory = await getOnThisDayMemory(prisma, userId).catch(() => null);
  return memory ? <HomeMemoryPreview memory={memory} /> : null;
}

export default async function HomePage() {
  const user = await getCurrentUserFromCookieStore(await cookies());
  if (!user) return <LandingPage />;

  return (
    <AppShell>
      <main className="space-y-6 overflow-x-hidden px-4 pb-8 pt-5 sm:space-y-8 sm:px-6 sm:py-8 lg:px-12">
        <HomeHero user={user} />
        <Suspense fallback={<HomeRecentPhotosSkeleton />}>
          <RecentUploads userId={user.id} />
        </Suspense>
        <HomeQuickActions />
        <Suspense fallback={null}>
          <LibraryStats userId={user.id} storageUsed={user.storageUsed} storageLimit={user.storageLimit} />
        </Suspense>
        <Suspense fallback={null}>
          <MemorySpotlight userId={user.id} />
        </Suspense>
      </main>
    </AppShell>
  );
}
