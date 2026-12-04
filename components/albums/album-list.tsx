"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { AlbumCard } from "@/components/albums/album-card";
import { CreateAlbumModal } from "@/components/albums/create-album-modal";
import { useUpload } from "@/components/upload/upload-provider";
import { useMessage } from "@/components/ui/message";
import { rememberAlbumListPosition, restoreAlbumListPosition } from "@/lib/client/album-list-navigation";

type AlbumItem = {
  id: string;
  name: string;
  description: string | null;
  coverPhotoId: string | null;
  coverUrl: string | null;
  lastPhotoUrl: string | null;
  isDefault: boolean;
  isImmutable: boolean;
  photoCount: number;
  memberCount: number;
  role: string;
  updatedAt: string;
};

export function AlbumList() {
  const { uploadRevision } = useUpload();
  const loadSequence = useRef(0);
  const [albums, setAlbums] = useState<AlbumItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [authRequired, setAuthRequired] = useState(false);
  const searchParams = useSearchParams();
  const searchFromUrl = searchParams.get("q") ?? "";
  const [search, setSearch] = useState(searchFromUrl);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const message = useMessage();
  const searchTerm = search.trim().toLowerCase();
  const visibleAlbums = albums.filter((album) => album.name.toLowerCase().includes(searchTerm));

  const closeCreate = useCallback(() => {
    setShowCreate(false);
    setCreateError(null);
  }, []);

  async function load() {
    const sequence = ++loadSequence.current;
    try {
      const response = await fetch("/api/albums", { cache: "no-store" });
      if (sequence !== loadSequence.current) return;
      if (response.status === 401) {
        setAuthRequired(true);
        return;
      }
      const json = await response.json();
      if (!response.ok) throw new Error(json.error ?? "Failed to load albums");
      if (sequence !== loadSequence.current) return;
      setAlbums(json.data);
      setAuthRequired(false);
      setError(null);
    } catch (err) {
      if (sequence !== loadSequence.current) return;
      setError(err instanceof Error ? err.message : "Failed to load albums");
    } finally {
      if (sequence === loadSequence.current) setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [uploadRevision]);

  useEffect(() => {
    setSearch(new URLSearchParams(window.location.search).get("q") ?? "");
  }, [searchFromUrl]);

  useEffect(() => {
    if (loading || error || authRequired) return;
    const frame = requestAnimationFrame(() => restoreAlbumListPosition(new URLSearchParams(window.location.search).get("q") ?? ""));
    return () => cancelAnimationFrame(frame);
  }, [loading, error, authRequired]);

  function updateSearch(value: string) {
    setSearch(value);
    const url = new URL(window.location.href);
    if (value) url.searchParams.set("q", value);
    else url.searchParams.delete("q");
    window.history.replaceState(null, "", url);
  }

  async function createAlbum() {
    if (creating || !newName.trim()) return;
    setCreating(true);
    setCreateError(null);
    try {
      const response = await fetch("/api/albums", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: newName.trim(), description: newDesc.trim() || undefined }),
      });
      if (!response.ok) {
        const json = await response.json();
        throw new Error(json.error ?? "创建相册失败，请重试");
      }
      setNewName("");
      setNewDesc("");
      closeCreate();
      message.success("相册已创建");
      await load();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "创建相册失败，请重试");
    } finally {
      setCreating(false);
    }
  }

  if (loading) {
    return (
      <div className="noir-glass-panel rounded-2xl p-6 text-[var(--muted)]">
        加载相册...
      </div>
    );
  }

  if (authRequired) {
    return (
      <section className="noir-glass-panel rounded-[2rem] p-6 sm:p-8">
        <div className="max-w-2xl space-y-5">
          <h2 className="text-3xl font-black text-[var(--text)]">
            请先
            <Link href="/login" className="underline decoration-[var(--accent)] underline-offset-4 hover:text-[var(--accent)]">
              登录
            </Link>
          </h2>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[var(--accent)] px-5 text-sm font-bold text-black"
            >
              去登录
            </Link>
            <Link
              href="/register"
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[var(--border-strong)] px-5 text-sm font-bold text-[var(--text)]"
            >
              去注册
            </Link>
          </div>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-400/30 bg-red-950/30 p-6 text-[var(--danger)]">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-medium text-[var(--film)]">ALBUMS / {visibleAlbums.length}</p>
        <div className="flex flex-wrap gap-2">
          <div className="flex min-h-11 min-w-0 flex-[1_1_12rem] items-center gap-2 rounded-lg border border-[var(--border)] px-3 focus-within:border-[var(--film)] sm:w-64">
            <Search size={16} aria-hidden="true" className="shrink-0 text-[var(--muted)]" />
            <input
              type="search"
              aria-label="搜索相册"
              placeholder="搜索相册名称"
              value={search}
              onChange={(event) => updateSearch(event.target.value)}
              className="min-w-0 flex-1 bg-transparent text-sm text-[var(--text)] outline-none placeholder:text-[var(--muted)] [&::-webkit-search-cancel-button]:hidden"
            />
            {search ? (
              <button
                type="button"
                aria-label="清空搜索"
                onClick={() => updateSearch("")}
                className="inline-flex size-8 shrink-0 items-center justify-center rounded text-[var(--muted)] hover:bg-white/[0.08] hover:text-[var(--text)]"
              >
                <X size={16} aria-hidden="true" />
              </button>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => {
              setCreateError(null);
              setShowCreate(true);
            }}
            className="inline-flex min-h-11 grow items-center justify-center rounded-lg bg-[var(--accent)] px-4 text-sm font-bold text-black transition hover:bg-white sm:grow-0"
          >
            创建新相册
          </button>
        </div>
      </div>

      <CreateAlbumModal
        open={showCreate}
        name={newName}
        description={newDesc}
        creating={creating}
        error={createError}
        onNameChange={setNewName}
        onDescriptionChange={setNewDesc}
        onCreate={() => void createAlbum()}
        onClose={closeCreate}
      />

      {visibleAlbums.length === 0 ? (
        <div className="noir-glass-panel rounded-2xl p-6 text-[var(--muted)]">
          {albums.length > 0 ? "没有找到匹配的相册" : "暂无相册，创建一个开始吧！"}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {visibleAlbums.map((album) => (
            <AlbumCard
              key={album.id}
              albumId={album.id}
              name={album.name}
              description={album.description}
              coverUrl={album.coverUrl}
              lastPhotoUrl={album.lastPhotoUrl}
              isDefault={album.isDefault}
              isImmutable={album.isImmutable}
              photoCount={album.photoCount}
              memberCount={album.memberCount}
              role={album.role}
              updatedAt={album.updatedAt}
              listSearch={search}
              onNavigate={() => rememberAlbumListPosition(album.id, search)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
