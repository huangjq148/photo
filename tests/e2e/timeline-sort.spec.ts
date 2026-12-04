import { expect, test } from "@playwright/test";
import type { TimelinePhotoItem } from "@/lib/media/timeline";

function photo(id: string, date: string) {
  const image = "/landing/shore.webp";
  return {
    id,
    albumId: "album-1",
    albumName: "示例相册",
    displayName: id,
    originalName: `${id}.webp`,
    thumbnailUrl: image,
    previewUrl: image,
    originalUrl: image,
    mimeType: "image/webp",
    mediaType: "image",
    duration: null,
    width: 508,
    height: 508,
    takenAt: date,
    uploadedAt: date,
    effectiveAt: date,
    isFavorited: false,
  } satisfies TimelinePhotoItem;
}

test("切换时间线排序会重载第一页，并按新方向继续分页", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 960 });
  const newest = photo("最近的照片", "2026-12-03T12:00:00.000Z");
  const oldest = photo("最早的照片", "2026-11-28T12:00:00.000Z");
  const middle = photo("后续的照片", "2026-11-30T12:00:00.000Z");
  const requests: string[] = [];

  await page.route("**/api/timeline?*", async (route) => {
    const params = new URL(route.request().url()).searchParams;
    const order = params.get("sortOrder");
    const cursor = params.get("cursor");
    requests.push(`${order}:${cursor ?? "first"}`);
    const hasMore = order === "asc" && !cursor;
    await route.fulfill({
      json: {
        data: {
          items: order === "asc" ? [cursor ? middle : oldest] : [newest, middle],
          hasMore,
          nextCursor: hasMore ? "ascending-cursor" : null,
        },
      },
    });
  });

  await page.goto("/timeline");
  const photoNames = page.locator("article h3");
  const descending = page.getByRole("button", { name: "从新到旧" });
  const ascending = page.getByRole("button", { name: "从旧到新" });
  await expect(descending).toHaveAttribute("aria-pressed", "true");
  await expect(photoNames).toHaveText([newest.displayName, middle.displayName]);

  await ascending.click();
  await expect(ascending).toBeFocused();
  await expect(ascending).toHaveAttribute("aria-pressed", "true");
  await expect(photoNames).toHaveText([oldest.displayName, middle.displayName]);
  expect(requests).toEqual(["desc:first", "asc:first", "asc:ascending-cursor"]);

  await descending.click();
  await expect(photoNames).toHaveText([newest.displayName, middle.displayName]);
  expect(requests.at(-1)).toBe("desc:first");

  await page.setViewportSize({ width: 390, height: 740 });
  const grouping = page.getByRole("group", { name: "时间分组" });
  await expect(grouping.getByRole("button")).toHaveText(["日", "月", "年"]);
  await grouping.getByRole("button", { name: "按月" }).click();
  await expect(grouping.getByRole("button", { name: "按月" })).toHaveAttribute("aria-pressed", "true");
  await expect(grouping.getByRole("button", { name: "按月" })).toHaveCSS("background-color", "rgb(244, 240, 232)");
  await expect(grouping.getByRole("button", { name: "按日" })).toHaveAttribute("aria-pressed", "false");

  for (const [option, label] of [[descending, "从新到旧"], [ascending, "从旧到新"]] as const) {
    await expect(option).toHaveText("");
    await expect(option).toHaveAttribute("title", label);
    await expect(option).toHaveCSS("width", "44px");
    await expect(option.locator('svg[aria-hidden="true"]')).toBeVisible();
  }

  const card = page.locator("article").first();
  const selection = card.getByRole("button", { name: `选择 ${newest.displayName}` });
  const menu = card.getByRole("button", { name: "更多操作" });
  for (const control of [selection, menu]) {
    await expect(control).toHaveCSS("width", "44px");
    await expect(control).toHaveCSS("height", "44px");
    await expect(control).toHaveCSS("border-top-color", "rgba(255, 255, 255, 0.12)");
  }
});

test("时间线首屏和下一页失败后可以分别重试", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 960 });
  const recent = photo("最近上传", "2026-12-03T12:00:00.000Z");
  const earlier = photo("更早上传", "2026-12-02T12:00:00.000Z");
  let initialRequests = 0;
  let nextRequests = 0;

  await page.route("**/api/timeline?*", async (route) => {
    const cursor = new URL(route.request().url()).searchParams.get("cursor");
    if (cursor ? ++nextRequests === 1 : ++initialRequests === 1) {
      await route.fulfill({ status: 503, json: { error: "暂时不可用" } });
      return;
    }
    await route.fulfill({ json: { data: {
      items: [cursor ? earlier : recent],
      hasMore: !cursor,
      nextCursor: cursor ? null : "next-page",
    } } });
  });

  await page.goto("/timeline");
  const complete = page.getByText("已加载全部时间线内容");
  const retry = page.getByRole("button", { name: "重新加载时间线" });
  await expect(retry).toBeVisible();
  await expect(complete).toHaveCount(0);
  await retry.click();

  const retryMore = page.getByRole("button", { name: "重试加载更多" });
  await expect(retryMore).toBeVisible();
  await expect(page.getByRole("heading", { name: recent.displayName })).toBeVisible();
  expect(nextRequests).toBe(1);
  await retryMore.click();
  await expect(page.getByRole("heading", { name: earlier.displayName })).toBeVisible();
  await expect(complete).toBeVisible();
});
