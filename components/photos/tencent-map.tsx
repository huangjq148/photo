"use client";

import { Maximize } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { MapCluster, MapMediaPoint } from "@/lib/media/map";
import { toTencentCoordinates } from "@/lib/media/tencent-map-coordinates";

type LatLng = object;
type Bounds = { extend(position: LatLng): void };
type MapInstance = {
  setZoom(zoom: number): void;
  getZoom(): number;
  setCenter(center: LatLng): void;
  fitBounds(bounds: Bounds, options: { padding: number; maxZoom: number }): void;
  projectToContainer(position: LatLng): { x: number; y: number };
  on(event: string, callback: () => void): void;
  destroy(): void;
};
type TencentApi = {
  Map: new (element: HTMLElement, options: object) => MapInstance;
  LatLngBounds: new () => Bounds;
  LatLng: new (latitude: number, longitude: number) => LatLng;
};
declare global {
  interface Window { TMap?: TencentApi }
}

let sdkPromise: Promise<TencentApi> | undefined;
function loadMap(key: string): Promise<TencentApi> {
  if (window.TMap) return Promise.resolve(window.TMap);
  if (sdkPromise) return sdkPromise;
  sdkPromise = new Promise<TencentApi>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://map.qq.com/api/gljs?v=1&key=${encodeURIComponent(key)}`;
    script.onload = () => window.TMap ? resolve(window.TMap) : reject(new Error("腾讯地图加载失败"));
    script.onerror = () => reject(new Error("腾讯地图加载失败，请检查网络和 Key"));
    document.head.appendChild(script);
  }).catch((error) => {
    sdkPromise = undefined;
    throw error;
  });
  return sdkPromise;
}

function mapPosition(sdk: TencentApi, latitude: number, longitude: number) {
  const position = toTencentCoordinates(latitude, longitude);
  return new sdk.LatLng(position.latitude, position.longitude);
}

export function TencentMap({ clusters, points, selectedId, onZoomChange, onSelect }: {
  clusters: MapCluster[];
  selectedId: string | null;
  points: MapMediaPoint[];
  onZoomChange: (zoom: number) => void;
  onSelect: (id: string) => void;
}) {
  const element = useRef<HTMLDivElement>(null);
  const map = useRef<MapInstance | null>(null);
  const api = useRef<TencentApi | null>(null);
  const latestClusters = useRef(clusters);
  const zoomChanged = useRef(onZoomChange);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const fittedInitially = useRef(false);
  latestClusters.current = clusters;
  zoomChanged.current = onZoomChange;

  const [visibleMarkers, setVisibleMarkers] = useState<Array<{ cluster: MapCluster; x: number; y: number }>>([]);
  const updateMarkers = useCallback(() => {
    const sdk = api.current;
    const instance = map.current;
    const container = element.current;
    if (!sdk || !instance || !container) return;

    setVisibleMarkers(latestClusters.current.flatMap((cluster) => {
      const { x, y } = instance.projectToContainer(mapPosition(sdk, cluster.latitude, cluster.longitude));
      if (x < 0 || y < 0 || x > container.clientWidth || y > container.clientHeight) return [];
      return [{ cluster, x, y }];
    }));
  }, []);

  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_TENCENT_MAP_KEY;
    if (!key) return;
    let cancelled = false;
    void loadMap(key).then((sdk) => {
      if (cancelled || !element.current) return;
      api.current = sdk;
      const initial = latestClusters.current[0];
      const position = initial ? toTencentCoordinates(initial.latitude, initial.longitude) : { latitude: 35, longitude: 105 };
      const instance = new sdk.Map(element.current, {
        center: new sdk.LatLng(position.latitude, position.longitude), zoom: 4,
      });
      map.current = instance;
      instance.on("zoom", () => zoomChanged.current(instance.getZoom()));
      instance.on("bounds_changed", updateMarkers);
      instance.on("resize", updateMarkers);
      setReady(true);
    }).catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : "腾讯地图加载失败"); });
    return () => {
      cancelled = true;
      map.current?.destroy();
      map.current = null;
      api.current = null;
    };
  }, [updateMarkers]);

  useEffect(() => {
    if (ready) updateMarkers();
  }, [clusters, ready, updateMarkers]);

  const fitPoints = useCallback(() => {
    const sdk = api.current;
    const instance = map.current;
    const first = points[0];
    if (!sdk || !instance || !first) return;
    const samePosition = points.every((point) =>
      point.latitude === first.latitude && point.longitude === first.longitude
    );
    if (samePosition) {
      instance.setCenter(mapPosition(sdk, first.latitude, first.longitude));
      instance.setZoom(14);
    } else {
      const bounds = new sdk.LatLngBounds();
      for (const point of points) bounds.extend(mapPosition(sdk, point.latitude, point.longitude));
      instance.fitBounds(bounds, { padding: 52, maxZoom: 16 });
    }
  }, [points]);

  useEffect(() => {
    if (!ready || fittedInitially.current || points.length === 0) return;
    fittedInitially.current = true;
    fitPoints();
  }, [ready, points.length, fitPoints]);

  useEffect(() => {
    if (!ready || !selectedId || !map.current || !api.current) return;
    const cluster = latestClusters.current.find((item) => item.items.some((point) => point.id === selectedId));
    if (!cluster) return;
    const point = toTencentCoordinates(cluster.latitude, cluster.longitude);
    map.current.setCenter(new api.current.LatLng(point.latitude, point.longitude));
  }, [selectedId, ready]);

  const message = !process.env.NEXT_PUBLIC_TENCENT_MAP_KEY
    ? "请配置腾讯地图 Key 后查看地图"
    : error;
  return (
    <div role="region" aria-label="腾讯地图" className="relative isolate h-[55svh] min-h-80 overflow-hidden rounded-2xl border border-[var(--border)] bg-[#08111f] lg:h-[min(68vh,48rem)]">
      <div ref={element} className="absolute inset-0 z-0" />
      <div className="pointer-events-none absolute inset-0 z-10">
        {visibleMarkers.map(({ cluster, x, y }) => {
          const selected = cluster.items.some((point) => point.id === selectedId);
          return (
            <button
              key={cluster.key}
              type="button"
              aria-label={`查看标记中的 ${cluster.count} 项媒体`}
              aria-pressed={selected}
              style={{ left: x, top: y }}
              onClick={() => {
                const first = cluster.items[0];
                if (first) onSelect(first.id);
              }}
              className={`pointer-events-auto absolute grid size-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 font-semibold shadow-md focus-visible:outline-2 ${
                selected ? "z-10 border-[#171c2b] bg-[#f0d089] text-[#171c2b]" : "border-white bg-[#171c2b] text-white"
              }`}
            >
              {cluster.count}
            </button>
          );
        })}
      </div>
      {ready && points.length > 0 ? (
        <button type="button" onClick={fitPoints} className="absolute left-3 top-3 z-20 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#171c2b] px-3 text-sm font-semibold text-white shadow-md">
          <Maximize aria-hidden="true" size={16} />
          查看全部标记
        </button>
      ) : null}
      {message ? <div role="status" className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-white">{message}</div> : null}
    </div>
  );
}
