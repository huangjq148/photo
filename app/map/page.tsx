import { MapGallery } from "@/components/photos/map-gallery";

export default function MapPage() {
  return (
    <main className="map-page px-4 pb-8 pt-4 sm:px-8 sm:py-8 lg:px-10">
      <div className="mx-auto max-w-7xl space-y-4 sm:space-y-6">
        <h1 className="text-2xl font-black text-[var(--text)] sm:text-3xl">地图视图</h1>

        <MapGallery />
      </div>
    </main>
  );
}
