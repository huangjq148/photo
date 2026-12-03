/** Convert WGS-84 GPS coordinates to the GCJ-02 coordinates used by Tencent maps. */
export function toTencentCoordinates(latitude: number, longitude: number) {
  if (longitude < 72.004 || longitude > 137.8347 || latitude < 0.8293 || latitude > 55.8271) {
    return { latitude, longitude };
  }

  const x = longitude - 105;
  const y = latitude - 35;
  const common = (20 * Math.sin(6 * x * Math.PI) + 20 * Math.sin(2 * x * Math.PI)) * 2 / 3;
  let latDelta = -100 + 2 * x + 3 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
  latDelta += common + (20 * Math.sin(y * Math.PI) + 40 * Math.sin(y / 3 * Math.PI)) * 2 / 3;
  latDelta += (160 * Math.sin(y / 12 * Math.PI) + 320 * Math.sin(y * Math.PI / 30)) * 2 / 3;
  let lngDelta = 300 + x + 2 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
  lngDelta += common + (20 * Math.sin(x * Math.PI) + 40 * Math.sin(x / 3 * Math.PI)) * 2 / 3;
  lngDelta += (150 * Math.sin(x / 12 * Math.PI) + 300 * Math.sin(x / 30 * Math.PI)) * 2 / 3;
  const radLat = latitude / 180 * Math.PI;
  const magic = 1 - 0.006693421622965943 * Math.sin(radLat) ** 2;
  const sqrtMagic = Math.sqrt(magic);
  latDelta = latDelta * 180 / ((6378245 * (1 - 0.006693421622965943)) / (magic * sqrtMagic) * Math.PI);
  lngDelta = lngDelta * 180 / (6378245 / sqrtMagic * Math.cos(radLat) * Math.PI);
  return { latitude: latitude + latDelta, longitude: longitude + lngDelta };
}
