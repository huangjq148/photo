"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Play } from "lucide-react";
import { buildMediaViewerNavigationItems } from "@/components/photos/image-viewer-navigation";
import ImageViewer from "@/components/ui/image-viewer";
import { useUpload } from "@/components/upload/upload-provider";
import type { RecentPhoto } from "@/lib/home/queries";

type HomeRecentPhotosProps = {
  photos: RecentPhoto[];
};

function PhotoSkeleton() {
  return (
    <div className="aspect-square animate-pulse rounded-2xl noir-glass-panel" />
  );
}

const gridClassName = "grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6";

export function HomeRecentPhotosSkeleton() {
  return (
    <section className="mx-auto max-w-5xl">
      <div className="mb-4 h-6 w-32 animate-pulse rounded-full noir-glass-chip" />
      <div className={gridClassName}>
        {Array.from({ length: 6 }).map((_, i) => (
          <PhotoSkeleton key={i} />
        ))}
      </div>
    </section>
  );
}

export function HomeRecentPhotos({ photos }: HomeRecentPhotosProps) {
  const { openUpload, uploadRevision } = useUpload();
  const router = useRouter();
  const lastUploadRevision = useRef(uploadRevision);
  useEffect(() => {
    if (lastUploadRevision.current === uploadRevision) return;
    lastUploadRevision.current = uploadRevision;
    router.refresh();
  }, [router, uploadRevision]);

  const items = buildMediaViewerNavigationItems(photos);
  if (items.length === 0) {
    return (
      <section aria-labelledby="recent-uploads-title" className="mx-auto max-w-5xl text-center">
        <h2 id="recent-uploads-title" className="mb-4 text-lg font-bold text-[var(--text)]">最近上传</h2>
        <div className="noir-glass-panel rounded-2xl px-4 py-7">
          <p className="mb-4 text-[var(--muted)]">还没有照片，开始上传吧</p>
          <button
            type="button"
            onClick={() => openUpload()}
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[var(--accent)] px-6 text-sm font-bold text-black transition hover:bg-white"
          >
            上传照片
          </button>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="recent-uploads-title" className="mx-auto max-w-5xl">
      <div className="mb-4 flex items-center justify-between">
        <h2 id="recent-uploads-title" className="text-lg font-bold text-[var(--text)]">最近上传</h2>
        <Link
          href="/albums"
          className="inline-flex min-h-11 items-center px-1 text-sm font-medium text-[var(--muted)] transition hover:text-[var(--text)]"
        >
          查看全部 →
        </Link>
      </div>

      <div className={gridClassName}>
        {items.map((item) => (
          <div key={item.id} className="relative">
            <ImageViewer
              src={item.src}
              alt={item.alt}
              title={item.title}
              mediaType={item.mediaType}
              previewSrc={item.previewSrc}
              videoSrc={item.videoSrc}
              items={items}
              initialItemId={item.id}
              className="aspect-square w-full cursor-pointer rounded-xl noir-glass-panel focus-visible:outline-2 focus-visible:outline-[var(--film)] sm:rounded-2xl"
              imgClassName="h-full w-full object-cover"
            />
            {item.mediaType === "video" ? (
              <span className="pointer-events-none absolute bottom-2 right-2 rounded-full bg-black/70 p-1.5 text-white">
                <Play aria-hidden="true" size={14} fill="currentColor" />
              </span>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  );
}
