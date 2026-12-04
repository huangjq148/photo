import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as actions from "@/app/api/admin/users/[userId]/actions/route";

const { updateMany, adminSession } = vi.hoisted(() => ({ updateMany: vi.fn(), adminSession: vi.fn() }));
vi.mock("@/lib/db", () => ({ prisma: { user: { updateMany } } }));
vi.mock("@/lib/auth/admin-session", () => ({ getCurrentAdminSessionFromCookieStore: adminSession }));
vi.mock("@/lib/config", () => ({ getAppEnv: () => ({ JWT_SECRET: "test-secret" }) }));

const userId = "f6c1cb5a-3664-42a3-b669-0444331bed7c";
function update(body: unknown) {
  const request = new NextRequest(`http://localhost/api/admin/users/${userId}/actions`, {
    method: "PATCH",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });
  return actions.PATCH(request, { params: Promise.resolve({ userId }) });
}

beforeEach(() => {
  vi.resetAllMocks();
  adminSession.mockReturnValue({ admin: true });
  updateMany.mockResolvedValue({ count: 1 });
});

describe("administrator storage limit", () => {
  it("updates only the quota and returns an exact byte count", async () => {
    const response = await update({ storageLimit: "9223372036854775807" });
    expect(response.status).toBe(200);
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: userId }, data: { storage_limit: 9223372036854775807n },
    });
    await expect(response.json()).resolves.toEqual({ data: { userId, storageLimit: "9223372036854775807" } });
  });

  it("allows zero to suspend further uploads while keeping existing files", async () => {
    expect((await update({ storageLimit: "0" })).status).toBe(200);
    expect(updateMany).toHaveBeenCalledWith({ where: { id: userId }, data: { storage_limit: 0n } });
  });

  it.each([undefined, 10, "-1", "1.25", "9223372036854775808"])("rejects invalid quota %s", async (storageLimit) => {
    expect((await update({ storageLimit })).status).toBe(400);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("requires an administrator session", async () => {
    adminSession.mockReturnValue(null);
    expect((await update({ storageLimit: "10" })).status).toBe(401);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("returns 404 for a missing user", async () => {
    updateMany.mockResolvedValue({ count: 0 });
    expect((await update({ storageLimit: "10" })).status).toBe(404);
  });
});
