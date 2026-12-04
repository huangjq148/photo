"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { GlobalUploadDialog, type UploadAlbum } from "@/components/upload/global-upload-dialog";

type UploadLaunchOptions = {
  albumId?: string;
};

type UploadContextValue = {
  openUpload: (options?: UploadLaunchOptions) => void;
  minimizedUploadStatus: string | null;
  uploadRevision: number;
};

const UploadContext = createContext<UploadContextValue | null>(null);

async function fetchUploadAlbums(): Promise<UploadAlbum[]> {
  const response = await fetch("/api/albums");
  const json = await response.json();
  if (!response.ok) {
    throw new Error(json.error ?? "加载可上传相册失败");
  }

  const albums = Array.isArray(json.data) ? (json.data as UploadAlbum[]) : [];
  return albums.filter((album) => album.canUpload);
}

export function UploadProvider({ children }: { children: ReactNode }) {
  const [display, setDisplay] = useState<"closed" | "open" | "minimized">("closed");
  const [minimizedUploadStatus, setMinimizedUploadStatus] = useState<string | null>(null);
  const sessionOpen = display !== "closed";
  const [requestedAlbumId, setRequestedAlbumId] = useState<string | null>(null);
  const [albums, setAlbums] = useState<UploadAlbum[]>([]);
  const [loadingAlbums, setLoadingAlbums] = useState(false);
  const albumRequest = useRef(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selectedAlbumId, setSelectedAlbumId] = useState<string | null>(null);
  const [showCreateAlbum, setShowCreateAlbum] = useState(false);
  const [createAlbumName, setCreateAlbumName] = useState("");
  const [createAlbumDescription, setCreateAlbumDescription] = useState("");
  const [creatingAlbum, setCreatingAlbum] = useState(false);
  const [createAlbumError, setCreateAlbumError] = useState<string | null>(null);

  const [uploadRevision, setUploadRevision] = useState(0);
  const handleUploaded = useCallback(() => {
    setUploadRevision((revision) => revision + 1);
  }, []);

  function openUpload(options?: UploadLaunchOptions) {
    if (display === "closed") {
      setRequestedAlbumId(options?.albumId ?? null);
    }
    setDisplay("open");
  }

  const minimizeUpload = useCallback(() => setDisplay("minimized"), []);

  const closeCreateAlbum = useCallback(() => {
    setShowCreateAlbum(false);
    setCreateAlbumError(null);
  }, []);

  const closeUpload = useCallback(() => {
    albumRequest.current += 1;
    setDisplay("closed");
    setRequestedAlbumId(null);
    setSearch("");
    setSelectedAlbumId(null);
    setLoadingAlbums(false);
    setLoadError(null);
    closeCreateAlbum();
    setCreateAlbumName("");
    setCreateAlbumDescription("");
  }, [closeCreateAlbum]);

  async function refreshAlbums(preferredAlbumId: string | null = requestedAlbumId) {
    const request = ++albumRequest.current;
    setLoadingAlbums(true);
    setLoadError(null);

    try {
      const nextAlbums = await fetchUploadAlbums();
      if (request !== albumRequest.current) return;
      setAlbums(nextAlbums);
      setSelectedAlbumId(selectInitialUploadAlbum(nextAlbums, preferredAlbumId));
    } catch (error) {
      if (request !== albumRequest.current) return;
      setAlbums([]);
      setSelectedAlbumId(null);
      setLoadError(error instanceof Error ? error.message : "加载可上传相册失败");
    } finally {
      if (request === albumRequest.current) setLoadingAlbums(false);
    }
  }

  useEffect(() => {
    if (!sessionOpen) {
      return;
    }

    void refreshAlbums(requestedAlbumId);
  }, [sessionOpen, requestedAlbumId]);

  async function handleCreateAlbum() {
    if (creatingAlbum || !createAlbumName.trim()) {
      return;
    }

    setCreatingAlbum(true);
    setCreateAlbumError(null);
    try {
      const response = await fetch("/api/albums", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: createAlbumName.trim(),
          description: createAlbumDescription.trim() || undefined,
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json.error ?? "创建相册失败");
      }

      closeCreateAlbum();
      setCreateAlbumName("");
      setCreateAlbumDescription("");
      await refreshAlbums(json.data.id as string);
    } catch (error) {
      setCreateAlbumError(error instanceof Error ? error.message : "创建相册失败");
    } finally {
      setCreatingAlbum(false);
    }
  }

  const value: UploadContextValue = {
    openUpload,
    minimizedUploadStatus: display === "minimized" ? minimizedUploadStatus : null,
    uploadRevision,
  };

  return (
    <UploadContext.Provider value={value}>
      {children}
      <GlobalUploadDialog
        open={sessionOpen}
        minimized={display === "minimized"}
        albums={albums}
        loadingAlbums={loadingAlbums}
        loadError={loadError}
        search={search}
        selectedAlbumId={selectedAlbumId}
        showCreateAlbum={showCreateAlbum}
        createAlbumName={createAlbumName}
        createAlbumDescription={createAlbumDescription}
        creatingAlbum={creatingAlbum}
        createAlbumError={createAlbumError}
        onClose={closeUpload}
        onMinimize={minimizeUpload}
        onMinimizedStatusChange={setMinimizedUploadStatus}
        onSearchChange={setSearch}
        onSelectAlbum={setSelectedAlbumId}
        onOpenCreateAlbum={() => {
          setCreateAlbumError(null);
          setShowCreateAlbum(true);
        }}
        onCreateAlbumClose={closeCreateAlbum}
        onCreateAlbumNameChange={setCreateAlbumName}
        onCreateAlbumDescriptionChange={setCreateAlbumDescription}
        onCreateAlbum={handleCreateAlbum}
        onUploaded={handleUploaded}
      />
    </UploadContext.Provider>
  );
}

export function useUpload() {
  const context = useContext(UploadContext);
  if (!context) {
    throw new Error("useUpload must be used within UploadProvider");
  }

  return context;
}

export function selectInitialUploadAlbum(albums: UploadAlbum[], requestedAlbumId: string | null) {
  const selectableAlbums = albums.filter((album) => album.canUpload);
  if (selectableAlbums.length === 0) {
    return null;
  }

  if (requestedAlbumId) {
    const requested = selectableAlbums.find((album) => album.id === requestedAlbumId);
    if (requested) {
      return requested.id;
    }
  }

  const defaultAlbum = selectableAlbums.find((album) => album.isDefault);
  return defaultAlbum?.id ?? selectableAlbums[0]?.id ?? null;
}
