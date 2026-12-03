import { expect, test, type Page } from "@playwright/test";

const family = { id: "family", name: "家庭相册", canUpload: true };
const trip = { id: "trip", name: "Trip 2026", canUpload: true, isDefault: true };

async function mockAlbums(page: Page) {
  await page.route("**/api/albums", (route) => route.fulfill({ json: { data: [family, trip] } }));
}

async function mockAlbumDetail(page: Page, album = {}) {
  await page.route("**/api/albums/family", (route) => route.fulfill({
    json: { data: { ...family, photoCount: 0, memberCount: 1, role: "owner", ...album } },
  }));
}

test("finds albums by name and clears an unmatched search", async ({ page }) => {
  await mockAlbums(page);
  await page.goto("/albums");
  const search = page.getByRole("searchbox", { name: "搜索相册" });
  await search.fill("  trip  ");
  await expect(page.getByRole("link", { name: trip.name })).toBeVisible();
  await expect(page.getByRole("link", { name: family.name })).toHaveCount(0);
  await search.fill("missing");
  await expect(page.getByText("没有找到匹配的相册")).toBeVisible();
  await page.getByRole("button", { name: "清空搜索" }).click();
  await expect(page.getByRole("link", { name: family.name })).toBeVisible();
});

test("keeps the album list and draft available after a failed create", async ({ page }) => {
  let attempts = 0;
  await page.route("**/api/albums", async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({ json: { data: [family] } });
    } else if (++attempts === 1) {
      await route.fulfill({ status: 400, json: { error: "暂时无法创建相册" } });
    } else {
      await route.fulfill({ status: 201, json: { data: { id: "new-album" } } });
    }
  });
  await page.goto("/albums");
  await page.getByRole("button", { name: "创建新相册" }).click();
  const dialog = page.getByRole("dialog", { name: "创建新相册" });
  await dialog.getByLabel("相册名称").fill("周末");
  await dialog.getByLabel("相册描述（可选）").fill("家庭聚会");
  await dialog.getByRole("button", { name: "创建", exact: true }).click();
  await expect(dialog.getByRole("alert")).toHaveText("暂时无法创建相册");
  await expect(dialog.getByLabel("相册名称")).toHaveValue("周末");
  await expect(dialog.getByLabel("相册描述（可选）")).toHaveValue("家庭聚会");
  await expect(page.getByRole("link", { name: family.name })).toBeVisible();
  await dialog.getByRole("button", { name: "创建", exact: true }).click();
  await expect(dialog).toHaveCount(0);
});

test("locks the upload target while a file is uploading", async ({ page }) => {
  await mockAlbums(page);
  await mockAlbumDetail(page);
  await page.route("**/api/albums/family/photos?*", (route) => route.fulfill({ json: { data: { items: [], total: 0 } } }));
  let finishUpload!: () => void;
  const uploadPending = new Promise<void>((resolve) => { finishUpload = resolve; });
  await page.route("**/api/albums/family/photos/upload", async (route) => {
    await uploadPending;
    await route.fulfill({ status: 201, json: { data: { id: "uploaded-photo" } } });
  });

  await page.goto("/albums/family");
  await page.getByRole("group", { name: "相册操作" }).getByRole("button", { name: "上传新照片" }).click();
  const dialog = page.getByRole("dialog", { name: "上传照片" });
  const otherAlbum = dialog.getByRole("button", { name: /Trip 2026/ });
  await expect(otherAlbum).toBeEnabled();
  const request = page.waitForRequest("**/api/albums/family/photos/upload");
  await dialog.locator('input[type="file"]').first().setInputFiles({
    name: "test.png", mimeType: "image/png", buffer: Buffer.from("fixture"),
  });
  await request;
  try {
    await expect(otherAlbum).toBeDisabled();
    await expect(dialog.getByRole("button", { name: "新建相册" })).toBeDisabled();
  } finally {
    finishUpload();
  }
  await expect(otherAlbum).toBeEnabled();
});

test("keeps uploads disabled until a newly created target finishes loading", async ({ page }) => {
  await mockAlbumDetail(page);
  await page.route("**/api/albums/family/photos?*", (route) => route.fulfill({ json: { data: { items: [], total: 0 } } }));
  const newAlbum = { id: "new-album", name: "周末相册", canUpload: true };
  let created = false;
  let finishRefresh!: () => void;
  const refreshPending = new Promise<void>((resolve) => { finishRefresh = resolve; });
  await page.route("**/api/albums", async (route) => {
    if (route.request().method() === "POST") {
      created = true;
      await route.fulfill({ status: 201, json: { data: newAlbum } });
    } else if (created) {
      await refreshPending;
      await route.fulfill({ json: { data: [family, newAlbum] } });
    } else {
      await route.fulfill({ json: { data: [family] } });
    }
  });

  await page.goto("/albums/family");
  await page.getByRole("group", { name: "相册操作" }).getByRole("button", { name: "上传新照片" }).click();
  const upload = page.getByRole("dialog", { name: "上传照片" });
  await expect(upload.getByRole("button", { name: "上传文件区域" })).toBeEnabled();
  await upload.getByRole("button", { name: "新建相册" }).click();
  const create = page.getByRole("dialog", { name: "创建新相册" });
  await create.getByLabel("相册名称").fill(newAlbum.name);
  await create.getByRole("button", { name: "创建", exact: true }).click();
  try {
    await expect(create).toHaveCount(0);
    await expect(upload.getByText("加载可上传相册...")).toBeVisible();
    await expect(upload.getByRole("button", { name: "上传文件区域" })).toBeDisabled();
  } finally {
    finishRefresh();
  }
  await expect(upload.getByRole("button", { name: /周末相册/ })).toHaveAttribute("aria-pressed", "true");
  await expect(upload.getByRole("button", { name: "上传文件区域" })).toBeEnabled();
});

test("offers clear filters, then upload and add actions in an empty album", async ({ page }) => {
  await mockAlbumDetail(page);
  await page.route("**/api/albums/family/photos?*", (route) => route.fulfill({ json: { data: { items: [], total: 0 } } }));
  await page.goto("/albums/family?mediaType=video");
  await expect(page.getByRole("heading", { name: "当前筛选条件没有结果" })).toBeVisible();
  await page.getByRole("button", { name: "清空筛选", exact: true }).click();
  const emptyState = page.getByRole("heading", { name: "这个相册还没有照片" }).locator("..");
  await expect(emptyState.getByRole("button", { name: "上传照片" })).toBeVisible();
  await expect(emptyState.getByRole("button", { name: "从全部照片添加" })).toBeVisible();

  await page.getByRole("textbox", { name: "搜索照片和视频" }).fill("找不到");
  const searchState = page.getByRole("heading", { name: "没有找到匹配的照片" }).locator("..");
  await expect(searchState.getByRole("button", { name: "清空搜索" })).toHaveCount(1);
  await searchState.getByRole("button", { name: "清空搜索" }).click();
  await expect(emptyState).toBeVisible();
});

test("shows empty-album actions only when they apply to the album", async ({ page }) => {
  await page.route("**/api/albums/family/photos?*", (route) => route.fulfill({ json: { data: { items: [], total: 0 } } }));
  await mockAlbumDetail(page, { role: "member", canUpload: false });
  await page.goto("/albums/family");
  const emptyState = page.getByRole("heading", { name: "这个相册还没有照片" }).locator("..");
  await expect(emptyState).toBeVisible();
  await expect(emptyState.getByRole("button")).toHaveCount(0);

  await mockAlbumDetail(page, { isDefault: true });
  await page.reload();
  await expect(emptyState.getByRole("button", { name: "上传照片" })).toBeVisible();
  await expect(emptyState.getByRole("button", { name: "从全部照片添加" })).toHaveCount(0);
  await expect(emptyState).not.toContainText("从全部照片中添加");
});

test("uses the saved keyword when opening a gallery search URL", async ({ page }) => {
  await mockAlbumDetail(page);
  await page.route("**/api/albums/family/photos?*", (route) => route.fulfill({ json: { data: { items: [], total: 0 } } }));
  const searchRequest = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return url.pathname === "/api/albums/family/photos" && url.searchParams.get("keyword") === "missing";
  });
  await page.goto("/albums/family?q=missing");
  await expect(page.getByRole("heading", { name: "没有找到匹配的照片" })).toBeVisible();
  await searchRequest;
});

test("follows the displayed month groups in fullscreen", async ({ page }) => {
  await mockAlbumDetail(page, { photoCount: 2 });
  const photo = (id: string, displayName: string, takenAt: string) => ({
    id, displayName, originalName: `${id}.png`, thumbnailUrl: "/landing/shore.webp",
    previewUrl: "/landing/shore.webp", originalUrl: "/landing/shore.webp", mimeType: "image/png",
    mediaType: "image", width: 100, height: 100, size: 100, uploadedAt: takenAt, takenAt,
  });
  await page.route("**/api/albums/family/photos?*", (route) => route.fulfill({ json: { data: {
    items: [photo("jan", "一月照片", "2026-01-15T12:00:00Z"), photo("feb", "二月照片", "2026-02-15T12:00:00Z")], total: 2,
  } } }));
  await page.goto("/albums/family?groupBy=month&sortBy=takenAt&sortOrder=asc");
  const thumbnails = page.getByRole("button", { name: /查看图片：/ });
  await expect(thumbnails.first()).toHaveAccessibleName("查看图片：二月照片");
  await thumbnails.first().click();
  await page.getByRole("button", { name: "下一张" }).click({ timeout: 3000 });
  await expect(page.getByRole("dialog", { name: "一月照片" })).toBeVisible();
});
