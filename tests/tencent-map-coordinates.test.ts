import { describe, expect, it } from "vitest";
import { toTencentCoordinates } from "@/lib/media/tencent-map-coordinates";

describe("腾讯地图坐标", () => {
  it("converts mainland GPS coordinates to GCJ-02", () => {
    const result = toTencentCoordinates(39.908823, 116.39747);
    expect(result.latitude).toBeCloseTo(39.9102, 3);
    expect(result.longitude).toBeCloseTo(116.4037, 3);
  });

  it("leaves locations outside mainland China unchanged", () => {
    expect(toTencentCoordinates(51.5072, -0.1276)).toEqual({ latitude: 51.5072, longitude: -0.1276 });
  });
});
