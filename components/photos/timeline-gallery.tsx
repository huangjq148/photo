"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CalendarArrowDown, CalendarArrowUp } from "lucide-react";
import ImageViewer from "@/components/ui/image-viewer";
import { PhotoCardActions } from "@/components/photos/photo-card-actions";
import { useMessage } from "@/components/ui/message";
import { BatchAddPhotosToAlbumModal } from "@/components/albums/batch-add-photos-to-album-modal";
import { buildMediaViewerNavigationItems } from "@/components/photos/image-viewer-navigation";
import { TakenAtEditorModal } from "@/components/photos/taken-at-editor-modal";
import { getMediaDeleteActions } from "@/lib/media/delete-actions";
import {
  getTimelineEffectiveDate,
  groupTimelinePhotos,
  type TimelineGroupMode,
  type TimelinePhotoItem,
  type TimelineSortOrder,
  type TimelinePage,
} from "@/lib/media/timeline";
import { resolveDisplayName } from "@/lib/media/display-name";
import { PhotoGallerySizeControl, type PhotoSize } from "@/components/photos/photo-gallery-size-control";
import { GalleryGrid } from "@/components/photos/gallery-grid";
import { loadGalleryPreferences, updateGalleryPreferences } from "@/lib/client/gallery-preferences";

const PAGE_SIZE = 24;
const timelineOptionGroupClass = "inline-flex shrink-0 items-center rounded-lg noir-glass-chip p-1";
const timelineOptionClass = "inline-flex size-11 cursor-pointer items-center justify-center rounded-md text-xs font-medium text-[var(--muted)] transition-colors aria-[pressed=false]:hover:text-[var(--text)] aria-pressed:bg-[var(--accent)] aria-pressed:text-black focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--film)] sm:size-8";

async function fetchTimelinePage(sortOrder: TimelineSortOrder, signal: AbortSignal, cursor?: string) {
  const params = new URLSearchParams({ pageSize: String(PAGE_SIZE), sortOrder });
  if (cursor) params.set("cursor", cursor);

  const response = await fetch(`/api/timeline?${params}`, { cache: "no-store", signal });
  const json = await response.json();
  if (!response.ok) throw new Error(json.error ?? "加载时间线失败");
  return json.data as TimelinePage;
}

function formatTimelineMoment(date: Date) {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hour = date.getHours().toString().padStart(2, "0");
  const minute = date.getMinutes().toString().padStart(2, "0");
  return `${month}月${day}日 ${hour}:${minute}`;
}

function buildPhotoSummary(items: TimelinePhotoItem[]) {
  if (items.length === 0) {
    return "未选择任何媒体";
  }

  if (items.length === 1) {
    return resolveDisplayName(items[0]?.displayName ?? null, items[0]?.originalName ?? "");
  }

  return `已选择 ${items.length} 项媒体`;
}

type TimelinePhotoActionsProps = {
  photoName: string;
  selected: boolean;
  downloadHref?: string;
  onToggleSelection: () => void;
  onDownload?: () => void;
  onEditTakenAt: () => void;
  onAddToAlbum: () => void;
};

export function buildTimelinePhotoActionItems({
  downloadHref,
  onDownload,
  onEditTakenAt,
  onAddToAlbum,
}: Pick<TimelinePhotoActionsProps, "downloadHref" | "onDownload" | "onEditTakenAt" | "onAddToAlbum">) {
  return [
    ...(downloadHref
      ? [
          {
            key: "download",
            label: "下载",
            onSelect:
              onDownload ??
              (() => {
                window.location.href = downloadHref;
              }),
          },
        ]
      : []),
    { key: "edit-taken-at", label: "修改时间", onSelect: onEditTakenAt },
    { key: "add-to-album", label: "添加到相册", onSelect: onAddToAlbum },
  ];
}

export function TimelinePhotoActions({
  photoName,
  selected,
  downloadHref,
  onToggleSelection,
  onDownload,
  onEditTakenAt,
  onAddToAlbum,
}: TimelinePhotoActionsProps) {
  const menuItems = buildTimelinePhotoActionItems({
    downloadHref,
    onDownload,
    onEditTakenAt,
    onAddToAlbum,
  });

  return (
    <div data-timeline-photo-actions="">
      <PhotoCardActions
        photoName={photoName}
        selected={selected}
        onSelect={onToggleSelection}
        menuItems={menuItems}
      />
    </div>
  );
}

export function TimelineGallery() {
  const [items, setItems] = useState<TimelinePhotoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<TimelineSortOrder>("desc");
  const [groupMode, setGroupMode] = useState<TimelineGroupMode>("day");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [refreshToken, setRefreshToken] = useState(0);
  const [batchAddOpen, setBatchAddOpen] = useState(false);
  const [editingPhoto, setEditingPhoto] = useState<TimelinePhotoItem | null>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const loadingRef = useRef(false);
  const requestScopeRef = useRef<{ controller: AbortController; sortOrder: TimelineSortOrder; refreshToken: number } | null>(null);
  const message = useMessage();
  const deleteAction = useMemo(() => getMediaDeleteActions({ surface: "timeline" }), []);
  const [photoSize, setPhotoSize] = useState<PhotoSize>(() => loadGalleryPreferences().photoSize);

  useEffect(() => {
    updateGalleryPreferences({ photoSize });
  }, [photoSize]);

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedItems = useMemo(
    () => items.filter((item) => selectedIdSet.has(item.id)),
    [items, selectedIdSet]
  );
  const selectedCount = selectedItems.length;
  const groupedItems = useMemo(() => groupTimelinePhotos(items, groupMode, sortOrder), [items, groupMode, sortOrder]);
  const navigationItems = useMemo(() => buildMediaViewerNavigationItems(items), [items]);
  const isAllSelected = items.length > 0 && selectedCount === items.length;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    requestScopeRef.current = { controller, sortOrder, refreshToken };
    loadingRef.current = true;
    setLoading(true);
    setLoadingMore(false);
    setError(null);
    setLoadMoreError(null);

    async function loadFirstPage() {
      try {
        const data = await fetchTimelinePage(sortOrder, signal);
        if (signal.aborted) return;

        setItems(data.items);
        setHasMore(data.hasMore);
        setNextCursor(data.nextCursor);
        setSelectedIds((current) => current.filter((id) => data.items.some((item) => item.id === id)));
      } catch (err) {
        if (signal.aborted) return;
        setItems([]);
        setHasMore(false);
        setNextCursor(null);
        setSelectedIds([]);
        setError(err instanceof Error ? err.message : "加载时间线失败");
      } finally {
        if (!signal.aborted) {
          loadingRef.current = false;
          setLoading(false);
        }
      }
    }

    void loadFirstPage();
    return () => controller.abort();
  }, [sortOrder, refreshToken]);

  const loadNextPage = useCallback(async () => {
    const scope = requestScopeRef.current;
    if (!scope || scope.sortOrder !== sortOrder || scope.refreshToken !== refreshToken || !nextCursor || loadingRef.current) {
      return;
    }

    const { signal } = scope.controller;
    if (signal.aborted) return;
    loadingRef.current = true;
    setLoadingMore(true);
    setLoadMoreError(null);

    try {
      const data = await fetchTimelinePage(sortOrder, signal, nextCursor);
      if (signal.aborted) return;

      setItems((current) => [...current, ...data.items]);
      setHasMore(data.hasMore);
      setNextCursor(data.nextCursor);
    } catch (err) {
      if (!signal.aborted) {
        setLoadMoreError(err instanceof Error ? err.message : "加载更多失败");
      }
    } finally {
      if (!signal.aborted) {
        loadingRef.current = false;
        setLoadingMore(false);
      }
    }
  }, [sortOrder, refreshToken, nextCursor]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasMore || loading || loadingMore || loadMoreError) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void loadNextPage();
        }
      },
      { rootMargin: "240px" }
    );

    observer.observe(sentinel);

    return () => {
      observer.disconnect();
    };
  }, [hasMore, loading, loadingMore, loadMoreError, loadNextPage]);

  function toggleSelection(itemId: string) {
    setSelectedIds((current) =>
      current.includes(itemId)
        ? current.filter((id) => id !== itemId)
        : [...current, itemId]
    );
  }

  function toggleSelectAll() {
    setSelectedIds(isAllSelected ? [] : items.map((item) => item.id));
  }

  async function deleteSelected() {
    if (selectedItems.length === 0) {
      return;
    }

    try {
      const response = await fetch("/api/photos/batch-trash", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photoIds: selectedItems.map((item) => item.id) }),
      });

      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(json.error ?? "删除失败");
      }

      const result = json.data as { succeededIds?: string[]; failed?: Array<{ id: string; message: string }> };
      const failedIds = result.failed?.map((item) => item.id) ?? [];

      if (failedIds.length > 0) {
        setSelectedIds(failedIds);
        message.error(result.failed?.[0]?.message ?? "部分删除失败");
      } else {
        setSelectedIds([]);
        message.success(deleteAction.successMessage, {
          label: "撤销",
          onSelect: async () => {
            await Promise.all(
              (result.succeededIds ?? []).map(async (photoId) => {
                const restoreResponse = await fetch(`/api/photos/${photoId}/restore`, { method: "POST" });
                const restoreJson = await restoreResponse.json().catch(() => ({}));
                if (!restoreResponse.ok) {
                  throw new Error(restoreJson.error ?? "撤销失败");
                }
              }),
            );
            setRefreshToken((current) => current + 1);
          },
        });
      }

      if ((result.succeededIds?.length ?? 0) > 0) {
        setRefreshToken((current) => current + 1);
      }
    } catch (err) {
      message.error(err instanceof Error ? err.message : "删除失败");
    }
  }

  async function saveTakenAt(photoId: string, nextTakenAt: string | null) {
    const response = await fetch(`/api/photos/${photoId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ takenAt: nextTakenAt }),
    });

    const json = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(json.error ?? "拍摄时间保存失败");
    }

    const updated = json.data as { id: string; takenAt: string | null };
    setItems((current) =>
      current.map((item) =>
        item.id === updated.id
          ? {
              ...item,
              takenAt: updated.takenAt,
              effectiveAt: updated.takenAt ?? item.uploadedAt,
            }
          : item
      )
    );
    setRefreshToken((current) => current + 1);
    message.success(updated.takenAt ? "拍摄时间已更新" : "拍摄时间已清除");
  }

  return (
    <div className="space-y-5">
      <div className="noir-glass-panel rounded-[2rem] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-sm text-[var(--muted)]">
                {loading ? "加载时间线…" : error ? "时间线暂不可用" : `已加载 ${items.length} 项`}
              </p>
              <PhotoGallerySizeControl value={photoSize} onChange={setPhotoSize} compact />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="时间分组" className={timelineOptionGroupClass}>
              {([
                ["day", "按日", "日"],
                ["month", "按月", "月"],
                ["year", "按年", "年"],
              ] as const).map(([key, label, text]) => (
                <button
                  key={key}
                  type="button"
                  aria-label={label}
                  aria-pressed={groupMode === key}
                  title={label}
                  onClick={() => setGroupMode(key)}
                  className={timelineOptionClass}
                >
                  {text}
                </button>
              ))}
            </div>

            <div role="group" aria-label="时间排序" className={timelineOptionGroupClass}>
              {([
                ["desc", "从新到旧", CalendarArrowDown],
                ["asc", "从旧到新", CalendarArrowUp],
              ] as const).map(([order, label, Icon]) => (
                <button
                  key={order}
                  type="button"
                  aria-label={label}
                  aria-pressed={sortOrder === order}
                  title={label}
                  onClick={() => {
                    if (sortOrder === order) return;
                    setLoading(true);
                    setSelectedIds([]);
                    setSortOrder(order);
                  }}
                  className={timelineOptionClass}
                >
                  <Icon aria-hidden="true" size={17} />
                </button>
              ))}
            </div>

            {!loading && items.length > 0 && (selectedCount > 0 ? (
              <div className="flex flex-wrap items-center gap-2 rounded-xl noir-glass-chip px-3 py-2">
                <span className="text-sm font-medium text-[var(--text)]">已选择 {selectedCount} 项</span>
                <button
                  type="button"
                  onClick={() => setBatchAddOpen(true)}
                  className="inline-flex h-9 items-center justify-center rounded-lg bg-[var(--accent)] px-4 text-sm font-bold text-black"
                >
                  批量添加到相册
                </button>
                <button
                  type="button"
                  onClick={() => void deleteSelected()}
                  className="inline-flex h-9 items-center justify-center rounded-lg bg-[var(--danger)] px-4 text-sm font-bold text-black"
                >
                  {deleteAction.label}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="inline-flex h-9 items-center justify-center rounded-lg border border-[var(--border)] px-4 text-sm font-bold text-[var(--text)]"
                >
                  取消选择
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={toggleSelectAll}
                className="inline-flex h-10 items-center justify-center rounded-lg border border-[var(--border)] px-4 text-sm font-bold text-[var(--text)]"
              >
                {isAllSelected ? "取消全选" : "全选当前页"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {!loading && error ? (
        <div className="noir-glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 sm:p-6">
          <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>
          <button
            type="button"
            onClick={() => setRefreshToken((current) => current + 1)}
            className="min-h-11 rounded-lg border border-[var(--border-strong)] px-4 text-sm font-semibold hover:bg-white/[0.08]"
          >
            重新加载时间线
          </button>
        </div>
      ) : null}
      {!loading && !error && items.length === 0 ? (
        <div className="noir-glass-panel rounded-2xl p-6 text-[var(--muted)]">暂无可浏览的时间线内容</div>
      ) : null}
      <div className="space-y-8" aria-busy={loading}>
        {!loading && Array.from(groupedItems.entries()).map(([label, group]) => (
          <section key={label} className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-[var(--text)]">{label}</h2>
              <p className="text-xs text-[var(--muted)]">{group.length} 项</p>
            </div>

            <GalleryGrid photoSize={photoSize}>
              {group.map((photo) => {
                const isVideo = photo.mediaType === "video" || photo.mimeType.startsWith("video/");
                const displayName = resolveDisplayName(photo.displayName, photo.originalName);
                const effectiveAt = getTimelineEffectiveDate(photo);

                return (
                  <article
                    key={photo.id}
                    className="group overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-strong)]/80 transition hover:border-[var(--border-strong)]"
                  >
                    <div className="relative">
                      <ImageViewer
                        src={photo.thumbnailUrl}
                        alt={displayName}
                        previewSrc={isVideo ? photo.previewUrl : photo.mimeType === "image/gif" ? photo.originalUrl : photo.previewUrl}
                        videoSrc={isVideo ? photo.originalUrl : undefined}
                        mediaType={isVideo ? "video" : "image"}
                        items={navigationItems}
                        initialItemId={photo.id}
                        className="group/img block w-full"
                        imgClassName="aspect-[4/3] w-full object-cover transition duration-300 group-hover/img:scale-[1.02]"
                      />

                      <TimelinePhotoActions
                        photoName={displayName}
                        selected={selectedIdSet.has(photo.id)}
                        downloadHref={`/api/photos/${photo.id}/download`}
                        onToggleSelection={() => toggleSelection(photo.id)}
                        onEditTakenAt={() => setEditingPhoto(photo)}
                        onAddToAlbum={() => {
                          setSelectedIds((current) =>
                            current.includes(photo.id) ? current : [...current, photo.id]
                          );
                          setBatchAddOpen(true);
                        }}
                      />
                    </div>

                    <div className="space-y-2 p-4">
                      <div>
                        <h3 className="truncate text-sm font-semibold text-[var(--text)]">{displayName}</h3>
                        <p className="truncate text-xs text-[var(--muted)]">{photo.albumName}</p>
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--muted)]">
                        <span>{formatTimelineMoment(effectiveAt)}</span>
                        <span>{photo.width} × {photo.height}</span>
                        {photo.isFavorited ? <span>已收藏</span> : null}
                      </div>
                    </div>
                  </article>
                );
              })}
            </GalleryGrid>
          </section>
        ))}
      </div>

      {!loading && !error && hasMore && items.length > 0 ? (
        <>
          <div ref={sentinelRef} className="h-1" />
          {loadingMore ? (
            <div role="status" className="py-4 text-center text-sm text-[var(--muted)]">加载更多...</div>
          ) : null}
          {loadMoreError ? (
            <div className="flex flex-wrap items-center justify-center gap-3 py-4">
              <p role="alert" className="text-sm text-[var(--danger)]">{loadMoreError}</p>
              <button
                type="button"
                onClick={() => void loadNextPage()}
                className="min-h-11 rounded-lg border border-[var(--border-strong)] px-4 text-sm font-semibold hover:bg-white/[0.08]"
              >
                重试加载更多
              </button>
            </div>
          ) : null}
        </>
      ) : !loading && !error && !hasMore && items.length > 0 ? (
        <div className="timeline-end-marker">已加载全部时间线内容</div>
      ) : null}

      <BatchAddPhotosToAlbumModal
        open={batchAddOpen}
        photoIds={selectedItems.map((item) => item.id)}
        photoLabel={buildPhotoSummary(selectedItems)}
        onClose={() => setBatchAddOpen(false)}
        onAdded={() => {
          setBatchAddOpen(false);
          setRefreshToken((current) => current + 1);
        }}
      />

      <TakenAtEditorModal
        open={!!editingPhoto}
        photoName={editingPhoto ? resolveDisplayName(editingPhoto.displayName, editingPhoto.originalName) : ""}
        currentTakenAt={editingPhoto?.takenAt ?? null}
        uploadedAt={editingPhoto?.uploadedAt ?? ""}
        onClose={() => setEditingPhoto(null)}
        onSave={async (takenAt) => {
          if (!editingPhoto) return;
          await saveTakenAt(editingPhoto.id, takenAt);
          setEditingPhoto(null);
        }}
      />
    </div>
  );
}
