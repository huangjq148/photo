import { describe, expect, it } from "vitest";
import { clusterMapPoints, mapQuerySchema, type MapMediaPoint } from "@/lib/media/map";

describe("map helpers", () => {
  it("parses false-like query values as false", () => {
    expect(mapQuerySchema.parse({ includeHidden: "0" }).includeHidden).toBe(false);
    expect(mapQuerySchema.parse({ includeHidden: "false" }).includeHidden).toBe(false);
    expect(mapQuerySchema.parse({ includeHidden: "1" }).includeHidden).toBe(true);
  });

  it("clusters nearby points by zoom level", () => {
    const points: MapMediaPoint[] = [
      {
        id: "11111111-1111-4111-8111-111111111111",
        albumId: "album-a",
        albumName: "A",
        displayName: null,
        originalName: "a.jpg",
        thumbnailUrl: "/a-thumb",
        previewUrl: "/a-preview",
        originalUrl: "/a-original",
        mimeType: "image/jpeg",
        mediaType: "image",
        duration: null,
        width: 100,
        height: 100,
        latitude: 31.2304,
        longitude: 121.4737,
        takenAt: "2026-07-10T08:00:00.000Z",
        uploadedAt: "2026-07-10T08:00:00.000Z",
        locationHidden: false,
        isFavorited: false,
        canEditLocation: true,
      },
      {
        id: "22222222-2222-4222-8222-222222222222",
        albumId: "album-a",
        albumName: "A",
        displayName: null,
        originalName: "b.jpg",
        thumbnailUrl: "/b-thumb",
        previewUrl: "/b-preview",
        originalUrl: "/b-original",
        mimeType: "image/jpeg",
        mediaType: "image",
        duration: null,
        width: 100,
        height: 100,
        latitude: 34.8,
        longitude: 123.9,
        takenAt: "2026-07-10T09:00:00.000Z",
        uploadedAt: "2026-07-10T09:00:00.000Z",
        locationHidden: false,
        isFavorited: false,
        canEditLocation: true,
      },
    ];

    const nearby = [
      points[0],
      { ...points[1], latitude: 31.2305, longitude: 121.4738 },
    ];
    expect(clusterMapPoints(nearby, 12)).toHaveLength(1);
    expect(clusterMapPoints(nearby, 20)).toHaveLength(2);
    const samePosition = [
      points[0],
      { ...points[1], latitude: points[0].latitude, longitude: points[0].longitude },
    ];
    expect(clusterMapPoints(samePosition, 20)).toHaveLength(1);

    const cityPoints = [
      { ...points[0], latitude: 24.5424, longitude: 118.071 },
      { ...points[1], latitude: 24.58, longitude: 118.13 },
    ];
    expect(clusterMapPoints(cityPoints, 12)).toHaveLength(2);
    expect(clusterMapPoints(cityPoints, 12.5)).toHaveLength(2);
    expect(clusterMapPoints([...cityPoints].reverse(), 12)).toEqual(clusterMapPoints(cityPoints, 12));

    // Nearby points across a grid boundary must still merge.
    const boundaryPoints = [
      { ...points[0], latitude: 0, longitude: -0.001 },
      { ...points[1], latitude: 0, longitude: 0.001 },
    ];
    expect(clusterMapPoints(boundaryPoints, 12)).toHaveLength(1);
    const dateLinePoints = [
      { ...points[0], latitude: 0, longitude: 179.999 },
      { ...points[1], latitude: 0, longitude: -179.999 },
    ];
    const dateLineCluster = clusterMapPoints(dateLinePoints, 12);
    expect(dateLineCluster).toHaveLength(1);
    expect(Math.abs(dateLineCluster[0].longitude)).toBeCloseTo(180);

    const lowZoom = clusterMapPoints(points, 3);
    expect(lowZoom).toHaveLength(1);
    expect(lowZoom[0]?.count).toBe(2);

    const highZoom = clusterMapPoints(points, 12);
    expect(highZoom).toHaveLength(2);
    expect(highZoom.map((cluster) => cluster.count)).toEqual([1, 1]);
  });
});
