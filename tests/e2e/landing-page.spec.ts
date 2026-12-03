import { devices, expect, test } from "@playwright/test";

test("访客首页可以用按钮和键盘循环浏览，入口指向登录和注册", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/转一下，\s*回到那天。/);
  await expect(page.getByRole("navigation", { name: "主导航" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "登录" })).toHaveAttribute("href", "/login");
  await expect(page.getByRole("status")).toContainText("1 / 7");
  const previous = page.getByRole("button", { name: "上一张照片" });
  await previous.click();
  await expect(page.getByRole("status")).toContainText("7 / 7");
  await previous.press("ArrowRight");
  await expect(page.getByRole("status")).toContainText("1 / 7");

  await page.getByRole("link", { name: "开始存照片" }).click();
  await expect(page).toHaveURL(/\/register$/);
  await page.goBack();
  await page.getByRole("link", { name: "登录" }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test.describe("手机", () => {
  const { viewport, deviceScaleFactor, isMobile, hasTouch } = devices["iPhone 13"];
  test.use({ viewport, deviceScaleFactor, isMobile, hasTouch });

  test("横滑切换照片，页面宽度与主按钮适配窄屏", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const carousel = page.getByRole("region", { name: "示例照片" });
    await expect(carousel).toBeVisible();
    await expect(page.getByRole("link", { name: "开始存照片" })).toBeInViewport();

    const session = await page.context().newCDPSession(page);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: 260, y: 170 }],
    });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: 140, y: 170 }],
    });
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });

    await expect(page.getByRole("status")).toContainText("2 / 7");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await expect(carousel.locator("img").nth(1)).toHaveJSProperty("complete", true);
    expect(await carousel.locator("img").nth(1).evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBeGreaterThan(0);
  });
});
