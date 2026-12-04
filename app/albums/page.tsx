import { AlbumList } from "@/components/albums/album-list";
import { Suspense } from "react";

export default function AlbumsPage() {
  return (
    <main className="px-4 pb-8 pt-5 sm:px-8 sm:py-8 lg:px-10">
      <div className="mx-auto max-w-7xl space-y-8">
        <Suspense fallback={<p className="noir-glass-panel rounded-2xl p-6 text-[var(--muted)]">加载相册...</p>}>
          <AlbumList />
        </Suspense>
      </div>
    </main>
  );
}
