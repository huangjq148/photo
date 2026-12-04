// @vitest-environment jsdom

import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AlbumSharePage from "@/app/share/album/[token]/page";
import { getPublicAlbumShare } from "@/lib/albums/shares";

vi.mock("@/lib/db", () => ({ prisma: {} }));
vi.mock("@/lib/albums/shares", () => ({ getPublicAlbumShare: vi.fn() }));

// Slide geometry is unavailable in jsdom. The tests exercise the actual dialog
// and its supplied media sources without relying on Embla's layout calculations.
vi.mock("embla-carousel-react", () => ({
  default: () => [undefined, undefined],
}));

type Share = Awaited<ReturnType<typeof getPublicAlbumShare>>;

const token = "public-share";
const photo: Share["photos"][number] = {
  id: "photo-1",
  displayName: "共享照片",
  originalName: "photo.jpg",
  thumbnailUrl: "/api/files/thumbnails/photo.jpg",
  previewUrl: "/api/files/previews/photo.jpg",
  originalUrl: "/api/files/originals/photo.jpg",
  mimeType: "image/jpeg",
  mediaType: "image",
  duration: null,
  width: 640,
  height: 480,
  takenAt: null,
  uploadedAt: "2026-11-28T11:11:03.000Z",
  addedAt: "2026-11-28T11:11:03.000Z",
  locationHidden: true,
};
const video: Share["photos"][number] = {
  ...photo,
  id: "video-1",
  displayName: "共享视频",
  originalName: "video.mp4",
  mimeType: "video/mp4",
  mediaType: "video",
  duration: 4,
};

function fileUrl(id: string, variant: string) {
  return `/api/album-shares/${token}/files/${id}/${variant}`;
}

describe("public album share page", () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("React", React);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  async function renderShare(allowDownload: boolean) {
    vi.mocked(getPublicAlbumShare).mockResolvedValue({
      id: "share-1",
      token,
      url: `/share/album/${token}`,
      createdAt: new Date(),
      expiresAt: null,
      revokedAt: null,
      allowDownload,
      albumId: "album-1",
      albumName: "共享相册",
      albumDescription: null,
      coverUrl: null,
      photoCount: 2,
      memberCount: 1,
      photos: [photo, video],
    });
    const page = await AlbumSharePage({ params: Promise.resolve({ token }) });
    act(() => root.render(page));
  }

  it("opens the selected thumbnail in the album viewer and keeps downloads explicit", async () => {
    await renderShare(true);

    const thumbnail = container.querySelector<HTMLButtonElement>('button[aria-label="查看视频：共享视频"]');
    expect(thumbnail).not.toBeNull();
    expect(thumbnail?.querySelector("img")?.getAttribute("src")).toBe(fileUrl(video.id, "thumbnail"));
    expect(container.querySelector('a[download="video.mp4"]')?.getAttribute("href")).toBe(fileUrl(video.id, "original"));

    act(() => thumbnail?.click());
    const dialog = document.querySelector('[role="dialog"]');
    expect(dialog?.getAttribute("aria-label")).toBe("共享视频");
    expect(dialog?.textContent).toContain("2 / 2");
    expect(dialog?.querySelector("video")?.getAttribute("src")).toBe(fileUrl(video.id, "original"));
    expect(dialog?.querySelector("img")?.getAttribute("src")).toBe(fileUrl(photo.id, "preview"));
  });

  it("previews a video poster without exposing original URLs when downloads are disabled", async () => {
    await renderShare(false);

    const thumbnail = container.querySelector<HTMLButtonElement>('button[aria-label="查看视频封面：共享视频"]');
    expect(thumbnail).not.toBeNull();
    expect(container.querySelector("a[download]")).toBeNull();

    act(() => thumbnail?.click());
    const dialog = document.querySelector('[role="dialog"]');
    expect(dialog?.getAttribute("aria-label")).toBe("共享视频");
    expect(dialog?.querySelector("video")).toBeNull();
    expect(dialog?.querySelector('img[alt="共享视频"]')?.getAttribute("src")).toBe(fileUrl(video.id, "preview"));
    expect(document.querySelector('[src$="/original"], [href$="/original"], [src^="/api/files/"]')).toBeNull();
  });
});
