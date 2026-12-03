// @vitest-environment jsdom

import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { MediaInfoDialog } from "@/components/photos/media-info-dialog";
import type { PhotoGalleryCardItem } from "@/components/photos/photo-gallery-card";

const photo: PhotoGalleryCardItem = {
  id: "photo-1",
  displayName: "相册照片",
  originalName: "album-photo.jpg",
  thumbnailUrl: "/thumb.jpg",
  previewUrl: "/preview.jpg",
  originalUrl: "/original.jpg",
  mimeType: "image/jpeg",
  mediaType: "image",
  duration: null,
  width: 1920,
  height: 1080,
  size: 1024,
  albumCount: 2,
  takenAt: null,
  uploadedAt: "2026-11-28T11:11:03.000Z",
  isFavorited: false,
  canEditName: true,
  locationHidden: true,
};

it("opens media info outside the clipped card and removes the overlay when closed", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const card = document.createElement("article");
  card.style.cssText = "overflow: hidden; transform: translateY(-2px)";
  document.body.appendChild(card);
  const root = createRoot(card);
  const onClose = vi.fn();

  try {
    act(() => root.render(<MediaInfoDialog open photo={photo} onClose={onClose} />));

    const dialog = document.body.querySelector<HTMLElement>('[role="dialog"]');
    expect(dialog?.parentElement?.parentElement).toBe(document.body);
    expect(card.contains(dialog)).toBe(false);
    act(() => dialog?.querySelector<HTMLButtonElement>('[aria-label="关闭"]')?.click());
    expect(onClose).toHaveBeenCalledOnce();

    act(() => root.render(<MediaInfoDialog open={false} photo={photo} onClose={onClose} />));
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
  } finally {
    act(() => root.unmount());
    card.remove();
    vi.unstubAllGlobals();
  }
});
