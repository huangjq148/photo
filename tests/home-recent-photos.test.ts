import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { HomeRecentPhotos } from "@/components/home/home-recent-photos";

vi.mock("@/components/upload/upload-provider", () => ({
  useUpload: () => ({ openUpload: vi.fn(), uploadRevision: 0 }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

const photo = {
  id: "media-1",
  albumId: "album-1",
  albumName: "家庭相册",
  thumbnailUrl: "/thumb/shore.jpg",
  previewUrl: "/preview/shore.jpg",
  originalUrl: "/files/shore.jpg",
  originalName: "shore.jpg",
  displayName: "海边",
  mimeType: "image/jpeg",
  mediaType: "image",
  uploadedAt: new Date("2026-12-03"),
};

describe("HomeRecentPhotos", () => {
  it("opens individual recent items in the viewer", () => {
    const html = renderToStaticMarkup(createElement(HomeRecentPhotos, { photos: [photo] }));

    expect(html).toContain('aria-label="查看图片：海边"');
    expect(html).not.toContain('href="/albums/album-1"');
  });

  it("offers upload directly in the empty state", () => {
    const html = renderToStaticMarkup(createElement(HomeRecentPhotos, { photos: [] }));

    expect(html).toMatch(/<button[^>]*>上传照片<\/button>/);
  });
});
