import { AlbumDetail } from "@/components/albums/album-detail";
import { albumListOriginParam } from "@/lib/client/album-list-navigation";

export default async function AlbumDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ albumId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ albumId }, query] = await Promise.all([params, searchParams]);
  const listSearch = query[albumListOriginParam];
  return (
    <main className="album-detail-page px-4 pb-10 pt-4 sm:px-8 sm:py-8 lg:px-10">
      <div className="mx-auto max-w-7xl">
        <AlbumDetail albumId={albumId} listSearch={typeof listSearch === "string" ? listSearch : undefined} />
      </div>
    </main>
  );
}
