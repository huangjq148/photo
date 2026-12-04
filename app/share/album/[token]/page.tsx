import { notFound } from "next/navigation";
import ImageViewer, { type ImageViewerNavigationItem } from "@/components/ui/image-viewer";
import { prisma } from "@/lib/db";
import { getPublicAlbumShare } from "@/lib/albums/shares";

export const dynamic = "force-dynamic";

type SharePageProps = {
  params: Promise<{
    token: string;
  }>;
};

function formatDate(value: string | null) {
  if (!value) return "永久有效";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "有效期未知";
  return date.toLocaleString("zh-CN", { hour12: false });
}

export default async function AlbumSharePage({ params }: SharePageProps) {
  const { token } = await params;

  try {
    const share = await getPublicAlbumShare(prisma, token);
    const entries = share.photos.map((photo) => {
      const baseUrl = `/api/album-shares/${token}/files/${photo.id}`;
      const name = photo.displayName?.trim() || photo.originalName;
      const downloadUrl = share.allowDownload ? `${baseUrl}/original` : undefined;
      const isVideo = photo.mediaType === "video";
      const videoSrc = isVideo ? downloadUrl : undefined;

      const item = {
        id: photo.id,
        mediaType: videoSrc ? "video" : "image",
        src: `${baseUrl}/thumbnail`,
        previewSrc: `${baseUrl}/preview`,
        videoSrc,
        alt: name,
        title: name,
      } satisfies ImageViewerNavigationItem;
      return { photo, item, downloadUrl, isVideo };
    });
    const items = entries.map(({ item }) => item);

    return (
      <main className="min-h-dvh bg-black px-4 py-5 text-[var(--text)] sm:px-10 sm:py-8">
        <div className="mx-auto max-w-7xl space-y-6">
          <section className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
            <div className="border-b border-[var(--border)] px-5 py-4 sm:px-7">
              <p className="text-sm font-medium text-[var(--film)]">公开相册分享</p>
              <h1 className="mt-2 text-3xl font-black leading-tight text-[var(--text)] sm:text-5xl">
                {share.albumName}
              </h1>
              {share.albumDescription ? (
                <p className="mt-3 max-w-3xl text-sm text-[var(--muted)]">{share.albumDescription}</p>
              ) : null}
              <div className="mt-4 flex flex-wrap gap-3 text-xs text-[var(--muted)]">
                <span>{share.photoCount} 张照片</span>
                <span>{share.memberCount} 位成员</span>
                <span>{share.allowDownload ? "允许下载" : "仅预览"}</span>
                <span>有效期：{formatDate(share.expiresAt?.toISOString() ?? null)}</span>
              </div>
            </div>

            <div className="grid gap-4 p-5 sm:p-7 md:grid-cols-2 xl:grid-cols-3">
              {entries.map(({ photo, item, downloadUrl, isVideo }) => {
                const triggerHint = isVideo
                  ? (item.videoSrc ? undefined : "查看视频封面")
                  : "查看图片预览";

                return (
                  <article
                    key={photo.id}
                    className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-strong)]/80"
                  >
                    <ImageViewer
                      {...item}
                      items={items}
                      initialItemId={item.id}
                      triggerHint={triggerHint}
                      className="aspect-[4/3] w-full cursor-pointer bg-black focus-visible:-outline-offset-4"
                      imgClassName="h-full w-full object-cover"
                    />
                    <div className="space-y-3 p-4">
                      <div>
                        <p className="truncate text-sm font-semibold text-[var(--text)]">
                          {item.title}
                        </p>
                        <p className="mt-1 text-xs text-[var(--muted)]">
                          {isVideo ? "视频" : "图片"} · {photo.width} × {photo.height}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {downloadUrl ? (
                          <a
                            href={downloadUrl}
                            download={photo.originalName}
                            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[var(--accent)] px-4 text-xs font-bold text-black"
                          >
                            下载
                          </a>
                        ) : (
                          <span className="text-xs text-[var(--muted)]">已关闭下载</span>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      </main>
    );
  } catch {
    notFound();
  }
}
