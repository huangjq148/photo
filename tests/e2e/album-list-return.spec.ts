import { expect, test } from "@playwright/test";

const albums = Array.from({ length: 15 }, (_, index) => ({
  id: `weekend-${index + 1}`,
  name: `周末相册 ${index + 1}`,
  photoCount: 0,
  memberCount: 1,
  role: "owner",
  updatedAt: "2026-07-01T00:00:00.000Z",
}));
const selected = albums[12];
const other = { ...albums[0], id: "other", name: "家庭相册" };

test.beforeEach(async ({ page }) => {
  await page.route("**/api/albums", (route) => route.fulfill({ json: { data: [...albums, other] } }));
  await page.route(`**/api/albums/${selected.id}`, (route) => route.fulfill({ json: { data: selected } }));
  await page.route(`**/api/albums/${selected.id}/photos?*`, (route) => route.fulfill({
    json: { data: { items: [], total: 0 } },
  }));
});

for (const viewport of [{ width: 390, height: 700 }, { width: 1280, height: 720 }]) {
  test(`restores the filtered list at ${viewport.width}px after returning from detail`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/albums");
    const search = page.getByRole("searchbox", { name: "搜索相册" });
    await search.fill("周末");
    await expect.poll(() => new URL(page.url()).searchParams.get("q")).toBe("周末");
    await expect(page.getByRole("link", { name: other.name })).toHaveCount(0);

    const card = page.getByRole("link", { name: selected.name });
    const scrollTop = () => page.evaluate((mobile) => mobile
      ? document.getElementById("main-content")!.scrollTop
      : window.scrollY, viewport.width < 1024);

    await card.scrollIntoViewIfNeeded();
    const savedScrollTop = await scrollTop();
    expect(savedScrollTop).toBeGreaterThan(600);
    await card.click();
    await expect(page.getByRole("heading", { name: selected.name, level: 1 })).toBeVisible();
    await page.getByRole("link", { name: "返回相册" }).click();

    await expect(search).toHaveValue("周末");
    await expect(page.getByRole("link", { name: other.name })).toHaveCount(0);
    await expect.poll(scrollTop).toBe(savedScrollTop);

    await card.click();
    await expect(page.getByRole("heading", { name: selected.name, level: 1 })).toBeVisible();
    await page.goBack();
    await expect(search).toHaveValue("周末");
    await expect.poll(scrollTop).toBe(savedScrollTop);
  });
}

test("opens a saved album-list search URL and removes the query when cleared", async ({ page }) => {
  await page.goto(`/albums?q=${encodeURIComponent("周末")}`);
  await expect(page.getByRole("searchbox", { name: "搜索相册" })).toHaveValue("周末");
  await expect(page.getByRole("link", { name: other.name })).toHaveCount(0);
  await page.getByRole("button", { name: "清空搜索" }).click();
  await expect(page).toHaveURL(/\/albums$/);
  await expect(page.getByRole("link", { name: other.name })).toBeVisible();
});

test("returns from an album opened directly to the unfiltered list", async ({ page }) => {
  await page.goto(`/albums/${selected.id}?q=photo`);
  await page.getByRole("link", { name: "返回相册" }).click();
  await expect(page).toHaveURL(/\/albums$/);
  await expect(page.getByRole("searchbox", { name: "搜索相册" })).toHaveValue("");
  await expect(page.getByRole("link", { name: other.name })).toBeVisible();
});
