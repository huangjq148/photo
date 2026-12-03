import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { toTencentCoordinates } from "@/lib/media/tencent-map-coordinates";

const booleanQueryValue = z.preprocess((value) => {
  if (typeof value !== "string") return value;

  const normalized = value.trim().toLowerCase();
  if (normalized === "1" || normalized === "true") return true;
  if (normalized === "0" || normalized === "false") return false;
  return value;
}, z.boolean());

export const mapQuerySchema = z.object({
  includeHidden: booleanQueryValue.optional().default(false),
});

export type MapMediaPoint = {
  id: string;
  albumId: string;
  albumName: string;
  displayName: string | null;
  originalName: string;
  thumbnailUrl: string;
  previewUrl: string;
  originalUrl: string;
  mimeType: string;
  mediaType: string;
  duration: number | null;
  width: number;
  height: number;
  latitude: number;
  longitude: number;
  takenAt: string | null;
  uploadedAt: string;
  locationHidden: boolean;
  isFavorited: boolean;
  canEditLocation: boolean;
};

export type MapCluster = {
  key: string;
  latitude: number;
  longitude: number;
  count: number;
  items: MapMediaPoint[];
};

type MapMediaRecord = {
  id: string;
  album_id: string;
  uploader_id: string;
  album: {
    name: string;
    creator_id: string;
  };
  albumPhotos?: {
    album: {
      creator_id: string;
    };
  }[];
  display_name: string | null;
  original_name: string;
  thumbnail_url: string;
  preview_url: string;
  original_url: string;
  mime_type: string;
  media_type: "image" | "video";
  duration_seconds: number | null;
  width: number;
  height: number;
  latitude: number | null;
  longitude: number | null;
  location_hidden: boolean;
  taken_at: Date | null;
  uploaded_at: Date;
  favorites?: { id: string }[];
};

function canEditLocation(record: MapMediaRecord, userId: string) {
  if (record.uploader_id === userId) return true;
  if (record.album.creator_id === userId) return true;

  for (const linked of record.albumPhotos ?? []) {
    if (linked.album.creator_id === userId) {
      return true;
    }
  }

  return false;
}

function mapMediaPoint(record: MapMediaRecord, userId: string): MapMediaPoint {
  return {
    id: record.id,
    albumId: record.album_id,
    albumName: record.album.name,
    displayName: record.display_name,
    originalName: record.original_name,
    thumbnailUrl: record.thumbnail_url,
    previewUrl: record.preview_url,
    originalUrl: record.original_url,
    mimeType: record.mime_type,
    mediaType: record.media_type,
    duration: record.duration_seconds,
    width: record.width,
    height: record.height,
    latitude: record.latitude ?? 0,
    longitude: record.longitude ?? 0,
    takenAt: record.taken_at?.toISOString() ?? null,
    uploadedAt: record.uploaded_at.toISOString(),
    locationHidden: record.location_hidden,
    isFavorited: !!record.favorites?.length,
    canEditLocation: canEditLocation(record, userId),
  };
}

function getEffectiveDate(item: Pick<MapMediaPoint, "takenAt" | "uploadedAt">) {
  return new Date(item.takenAt ?? item.uploadedAt);
}

const CLUSTER_RADIUS_PIXELS = 40;

function projectMapPoint(item: MapMediaPoint, worldSize: number) {
  const position = toTencentCoordinates(item.latitude, item.longitude);
  const latitude = Math.max(-85.05112878, Math.min(85.05112878, position.latitude));
  const sinLatitude = Math.sin(latitude * Math.PI / 180);
  return {
    x: ((position.longitude + 180) / 360 * worldSize + worldSize) % worldSize,
    y: (0.5 - Math.log((1 + sinLatitude) / (1 - sinLatitude)) / (4 * Math.PI)) * worldSize,
  };
}

export function clusterMapPoints(items: MapMediaPoint[], zoom: number): MapCluster[] {
  const worldSize = 256 * 2 ** zoom;
  // Equal cells wrap around the date line and remain at least one radius wide.
  const columnCount = Math.max(1, Math.floor(worldSize / CLUSTER_RADIUS_PIXELS));
  const cellSize = worldSize / columnCount;
  const buckets = new Map<string, Array<{ x: number; y: number; items: MapMediaPoint[] }>>();
  const groups: Array<{ x: number; y: number; items: MapMediaPoint[] }> = [];

  const sorted = [...items].sort((a, b) => {
    const delta = getEffectiveDate(b).getTime() - getEffectiveDate(a).getTime();
    if (delta !== 0) return delta;
    return b.id.localeCompare(a.id);
  });

  for (const item of sorted) {
    const position = projectMapPoint(item, worldSize);
    const column = Math.floor(position.x / cellSize);
    const row = Math.floor(position.y / cellSize);
    let nearest: (typeof groups)[number] | undefined;
    let nearestDistance = CLUSTER_RADIUS_PIXELS ** 2;

    for (let dx = -1; dx <= 1; dx++) {
      const neighborColumn = (column + dx + columnCount) % columnCount;
      for (let dy = -1; dy <= 1; dy++) {
        for (const group of buckets.get(`${neighborColumn}:${row + dy}`) ?? []) {
          const rawX = Math.abs(position.x - group.x);
          const distanceX = Math.min(rawX, worldSize - rawX);
          const distance = distanceX ** 2 + (position.y - group.y) ** 2;
          if (distance <= nearestDistance) {
            nearest = group;
            nearestDistance = distance;
          }
        }
      }
    }

    if (nearest) {
      nearest.items.push(item);
    } else {
      const group = { ...position, items: [item] };
      const key = `${column}:${row}`;
      const bucket = buckets.get(key) ?? [];
      bucket.push(group);
      buckets.set(key, bucket);
      groups.push(group);
    }
  }

  return groups
    .map(({ items: bucketItems }) => {
      const latitude = bucketItems.reduce((sum, item) => sum + item.latitude, 0) / bucketItems.length;
      // Average longitudes around the first point so date-line clusters stay nearby.
      const origin = bucketItems[0].longitude;
      const averageLongitude = origin + bucketItems.reduce((sum, item) =>
        sum + ((item.longitude - origin + 540) % 360 - 180), 0) / bucketItems.length;
      const longitude = (averageLongitude + 540) % 360 - 180;
      return {
        key: bucketItems[0].id,
        latitude,
        longitude,
        count: bucketItems.length,
        items: bucketItems,
      };
    })
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.key.localeCompare(b.key);
    });
}

export async function getMapMediaPoints(
  prisma: PrismaClient,
  context: { userId: string; includeHidden?: boolean }
): Promise<MapMediaPoint[]> {
  const records = await prisma.media.findMany({
    where: {
      status: "normal",
      latitude: { not: null },
      longitude: { not: null },
      ...(context.includeHidden ? {} : { location_hidden: false }),
      OR: [
        {
          album: {
            members: {
              some: { user_id: context.userId },
            },
          },
        },
        {
          albumPhotos: {
            some: {
              album: {
                members: {
                  some: { user_id: context.userId },
                },
              },
            },
          },
        },
      ],
    },
    include: {
      album: {
        select: {
          name: true,
          creator_id: true,
        },
      },
      albumPhotos: {
        select: {
          album: {
            select: {
              creator_id: true,
            },
          },
        },
      },
      favorites: {
        where: { user_id: context.userId },
        select: { id: true },
      },
    },
    orderBy: [
      { taken_at: "desc" },
      { uploaded_at: "desc" },
      { id: "desc" },
    ],
  });

  return (records as unknown as MapMediaRecord[])
    .filter((record) => record.latitude != null && record.longitude != null)
    .map((record) => mapMediaPoint(record, context.userId));
}
