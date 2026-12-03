"use client";

import { useEffect, useRef, useState } from "react";
import type { MapCluster } from "@/lib/media/map";
import { toTencentCoordinates } from "@/lib/media/tencent-map-coordinates";

type LatLng = object;
type MapInstance = {
  setZoom(zoom: number): void;
  getZoom(): number;
  setCenter(center: LatLng): void;
  on(event: string, callback: () => void): void;
  destroy(): void;
};
type MarkerInstance = {
  setGeometries(geometries: object[]): void;
  on(event: string, callback: (event: { geometry: { id: string } }) => void): void;
  setMap(map: null): void;
};
type TencentApi = {
  Map: new (element: HTMLElement, options: object) => MapInstance;
  LatLng: new (latitude: number, longitude: number) => LatLng;
  MultiMarker: new (options: object) => MarkerInstance;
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

export function TencentMap({ clusters, selectedId, zoom, onZoomChange, onSelect }: {
  clusters: MapCluster[];
  selectedId: string | null;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  onSelect: (id: string) => void;
}) {
  const element = useRef<HTMLDivElement>(null);
  const map = useRef<MapInstance | null>(null);
  const markers = useRef<MarkerInstance | null>(null);
  const api = useRef<TencentApi | null>(null);
  const latestClusters = useRef(clusters);
  const select = useRef(onSelect);
  const zoomChanged = useRef(onZoomChange);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  latestClusters.current = clusters;
  select.current = onSelect;
  zoomChanged.current = onZoomChange;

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
      const layer = new sdk.MultiMarker({ map: instance, geometries: [] });
      markers.current = layer;
      layer.on("click", (event) => {
        const cluster = latestClusters.current.find((item) => item.key === event.geometry.id);
        if (cluster?.items[0]) select.current(cluster.items[0].id);
      });
      instance.on("zoom_changed", () => zoomChanged.current(instance.getZoom()));
      setReady(true);
    }).catch((err) => { if (!cancelled) setError(err instanceof Error ? err.message : "腾讯地图加载失败"); });
    return () => {
      cancelled = true;
      markers.current?.setMap(null);
      markers.current = null;
      map.current?.destroy();
      map.current = null;
      api.current = null;
    };
  }, []);

  useEffect(() => {
    if (!ready || !markers.current || !api.current) return;
    const sdk = api.current;
    markers.current.setGeometries(clusters.map((cluster) => {
      const point = toTencentCoordinates(cluster.latitude, cluster.longitude);
      return {
        id: cluster.key,
        position: new sdk.LatLng(point.latitude, point.longitude),
      };
    }));
  }, [clusters, ready]);

  useEffect(() => {
    if (ready && map.current && Math.abs(map.current.getZoom() - zoom) > 0.01) map.current.setZoom(zoom);
  }, [zoom, ready]);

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
    <div className="relative overflow-hidden rounded-[2rem] border border-[var(--border)] bg-[#08111f]" style={{ aspectRatio: "2 / 1", minHeight: 320 }}>
      <div ref={element} className="absolute inset-0" aria-label="腾讯地图" />
      {message ? <div role="status" className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-white">{message}</div> : null}
    </div>
  );
}
