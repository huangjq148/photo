import { describe, expect, it, vi } from "vitest";
import { reserveStorageWithinLimit } from "@/lib/media/upload";

describe("storage reservation", () => {
  it("uses the database's current limit in the same statement as the increment", async () => {
    const executeRaw = vi.fn().mockResolvedValue(1);

    await reserveStorageWithinLimit({ $executeRaw: executeRaw }, "user-1", 100n);

    const [sql, increment, userId, uploadSize] = executeRaw.mock.calls[0];
    expect(sql.join("?")).toMatch(/SET storage_used = storage_used \+ \?[\s\S]*storage_used <= storage_limit - \?/);
    expect([increment, userId, uploadSize]).toEqual([100n, "user-1", 100n]);
  });

  it("rejects when the current quota cannot accommodate the upload", async () => {
    const executeRaw = vi.fn().mockResolvedValue(0);
    await expect(reserveStorageWithinLimit({ $executeRaw: executeRaw }, "user-1", 100n)).rejects.toThrow("存储空间不足");
  });
});
