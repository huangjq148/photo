// @vitest-environment jsdom

import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MobileNavigation } from "@/components/layout/mobile-navigation";
import { UploadProvider } from "@/components/upload/upload-provider";
import { uploadFile, type UploadRequestOptions, type UploadRequestResult } from "@/lib/client/upload-request";

vi.mock("next/navigation", () => ({
  usePathname: () => "/albums",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/lib/client/upload-request", () => ({ uploadFile: vi.fn() }));

const actEnvironment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };
let root: ReturnType<typeof createRoot>;
let finishUpload: (result: UploadRequestResult) => void;
let request: UploadRequestOptions;

function clickButton(label: string) {
  const button = Array.from(document.querySelectorAll<HTMLButtonElement>("button")).find(
    (candidate) => (candidate.getAttribute("aria-label") ?? candidate.textContent?.trim()) === label,
  );
  expect(button, label).toBeDefined();
  act(() => button?.click());
}

beforeEach(async () => {
  actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal("React", React);
  vi.stubGlobal("fetch", vi.fn(async () =>
    Response.json({
      data: [{ id: "family", name: "家庭相册", description: null, isDefault: true, canUpload: true }],
    }),
  ));
  vi.mocked(uploadFile).mockImplementation((options) => {
    request = options;
    return new Promise((resolve) => {
      finishUpload = resolve;
    });
  });
  const container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () => {
    root.render(<UploadProvider><MobileNavigation /></UploadProvider>);
  });
  await act(async () => clickButton("上传"));
  const input = document.querySelector<HTMLInputElement>('input[type="file"]');
  expect(input).not.toBeNull();
  Object.defineProperty(input, "files", {
    value: [new File(["1234"], "family.png", { type: "image/png" })],
  });
  act(() => input?.dispatchEvent(new Event("change", { bubbles: true })));
});

afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  delete actEnvironment.IS_REACT_ACT_ENVIRONMENT;
  vi.clearAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("background uploads", () => {
  it("keeps uploading when the dialog closes and reopens the same queue from navigation", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);

    clickButton("关闭弹框");
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(confirm).not.toHaveBeenCalled();
    expect(request.signal?.aborted).toBe(false);

    act(() => request.onProgress?.({ loaded: 2, total: 4 }));
    clickButton("查看上传队列，上传中 50%");
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain("family.png");
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain("总进度 50%");
    expect(uploadFile).toHaveBeenCalledOnce();

    clickButton("最小化");
    await act(async () => finishUpload({ kind: "success", status: 201, data: { id: "photo" } }));
    clickButton("查看上传队列，上传完成");
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain("已完成");
  });

  it("aborts the active requests only after explicitly confirming cancel all", () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);

    clickButton("取消全部");
    expect(request.signal?.aborted).toBe(false);

    clickButton("取消全部");
    expect(request.signal?.aborted).toBe(true);
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain("已取消");
  });
});
