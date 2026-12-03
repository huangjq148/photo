// @vitest-environment jsdom

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { UploadDropzone, filterUploadFiles } from "@/components/upload/upload-dropzone";

describe("filterUploadFiles", () => {
  it("accepts supported images and videos and rejects unsupported files", () => {
    const file = new File(["x"], "photo.png", { type: "image/png" });
    const badFile = new File(["x"], "notes.txt", { type: "text/plain" });

    const result = filterUploadFiles([file, badFile]);

    expect(result.files).toHaveLength(1);
    expect(result.files[0]?.name).toBe("photo.png");
    expect(result.rejected).toHaveLength(1);
    expect(result.rejected[0]?.reason).toContain("notes.txt");
  });
});

describe("UploadDropzone", () => {
  it("opens the file picker without a media filter and sends selected files to the same queue", () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    const onFiles = vi.fn();
    try {
      act(() => root.render(createElement(UploadDropzone, { onFiles })));
      const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
      const openPicker = vi.spyOn(input, "click").mockImplementation(() => undefined);
      const buttons = Array.from(container.querySelectorAll("button"));
      const fileButton = buttons.find((button) => button.textContent === "从文件管理器选择");
      const albumButton = buttons.find((button) => button.textContent === "从相册选择");

      expect(fileButton).toBeDefined();
      expect(albumButton).toBeDefined();
      act(() => fileButton?.click());
      expect(openPicker).toHaveBeenCalledTimes(1);
      expect(input.hasAttribute("accept")).toBe(false);
      expect(input.multiple).toBe(true);

      const photo = new File(["photo"], "photo.png", { type: "image/png" });
      Object.defineProperty(input, "files", { value: [photo] });
      act(() => input.dispatchEvent(new Event("change", { bubbles: true })));
      expect(onFiles).toHaveBeenCalledWith([photo]);

      const enter = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
      act(() => albumButton?.dispatchEvent(enter));
      expect(enter.defaultPrevented).toBe(false);
      act(() => albumButton?.click());
      expect(openPicker).toHaveBeenCalledTimes(2);
      expect(input.accept).toContain("image/png");
    } finally {
      act(() => root.unmount());
      container.remove();
      vi.unstubAllGlobals();
    }
  });

  it("renders the primary drop target and helper text", () => {
    const html = renderToStaticMarkup(
      createElement(UploadDropzone, {
        disabled: false,
        errorMessage: "格式不支持",
        onFiles: () => undefined,
      }),
    );

    expect(html).toContain("拖入照片或视频，或点击选择图片/视频");
    expect(html).toContain("支持 JPG、PNG、WebP、GIF、MP4、WebM 和 MOV");
    expect(html).toContain("格式不支持");
    expect(html).toContain("选择文件");
  });
});
