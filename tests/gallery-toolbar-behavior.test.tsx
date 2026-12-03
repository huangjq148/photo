// @vitest-environment jsdom

import React, { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GalleryToolbar } from "@/components/photos/gallery-toolbar";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mountedRoots: Root[] = [];
let animationFrameCallbacks: FrameRequestCallback[] = [];

function ToolbarHarness({
  onToggleSelectionMode = vi.fn(),
  selectionBusy = false,
}: {
  onToggleSelectionMode?: () => void;
  selectionBusy?: boolean;
} = {}) {
  const [searchValue, setSearchValue] = useState("");

  return (
    <GalleryToolbar
      query={searchValue}
      searchValue={searchValue}
      filteredCount={10}
      totalCount={10}
      activeFilterCount={0}
      hasActiveSelection={false}
      selectionMode={false}
      selectionBusy={selectionBusy}
      onSearchChange={setSearchValue}
      onClearSearch={() => setSearchValue("")}
      onToggleFilters={() => undefined}
      onChangeSort={() => undefined}
      onChangeGroup={() => undefined}
      onClearFilters={() => undefined}
      onToggleSelectionMode={onToggleSelectionMode}
    />
  );
}

function SortHarness({ initiallyOpen, onOpen }: { initiallyOpen: boolean; onOpen: () => void }) {
  const [filtersOpen, setFiltersOpen] = useState(initiallyOpen);

  return (
    <GalleryToolbar
      query=""
      searchValue=""
      filteredCount={10}
      totalCount={10}
      activeFilterCount={0}
      hasActiveSelection={false}
      selectionMode={false}
      selectionBusy={false}
      onSearchChange={() => undefined}
      onClearSearch={() => undefined}
      onToggleFilters={() => undefined}
      onChangeSort={() => {
        onOpen();
        setFiltersOpen(true);
      }}
      onChangeGroup={() => undefined}
      onClearFilters={() => undefined}
      onToggleSelectionMode={() => undefined}
      filtersOpen={filtersOpen}
      urlState={{ q: "", sortOrder: "desc" }}
    />
  );
}

function renderToolbar(onToggleSelectionMode = vi.fn(), selectionBusy = false) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  mountedRoots.push(root);

  act(() => {
    root.render(
      <ToolbarHarness
        onToggleSelectionMode={onToggleSelectionMode}
        selectionBusy={selectionBusy}
      />,
    );
  });

  return { container, onToggleSelectionMode };
}

function renderSortToolbar(initiallyOpen: boolean) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const onOpen = vi.fn();
  mountedRoots.push(root);

  act(() => {
    root.render(<SortHarness initiallyOpen={initiallyOpen} onOpen={onOpen} />);
  });

  return { container, onOpen };
}

function clickMobileSort(container: HTMLElement) {
  const trigger = container.querySelector('button[aria-label="排序"]') as HTMLButtonElement;

  act(() => {
    trigger.click();
  });
  act(() => {
    animationFrameCallbacks.splice(0).forEach((callback) => callback(0));
  });

  return trigger;
}

function openMobileSearch(container: HTMLElement) {
  const trigger = container.querySelector(
    'button[aria-label="搜索照片和视频"]',
  ) as HTMLButtonElement;

  act(() => {
    trigger.click();
  });
  act(() => {
    animationFrameCallbacks.splice(0).forEach((callback) => callback(0));
  });

  return container.querySelector(
    '[data-testid="gallery-mobile-search"] input',
  ) as HTMLInputElement;
}

function enterSearch(input: HTMLInputElement, value: string) {
  act(() => {
    const valueSetter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )?.set;
    valueSetter?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

beforeEach(() => {
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    animationFrameCallbacks.push(callback);
    return 1;
  });
});

afterEach(() => {
  act(() => {
    mountedRoots.splice(0).forEach((root) => root.unmount());
  });
  document.body.innerHTML = "";
  animationFrameCallbacks = [];
  vi.unstubAllGlobals();
});

describe("GalleryToolbar mobile behavior", () => {
  it("expands and focuses mobile search from the search button", () => {
    const { container } = renderToolbar();
    const trigger = container.querySelector(
      'button[aria-label="搜索照片和视频"]',
    ) as HTMLButtonElement;

    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(trigger.getAttribute("aria-controls")).toBe("gallery-mobile-search");

    const input = openMobileSearch(container);

    expect(input).not.toBeNull();
    expect(document.activeElement).toBe(input);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(container.querySelector("#gallery-mobile-search")).not.toBeNull();
  });

  it("blurs but keeps nonempty mobile search open on Escape", () => {
    const { container } = renderToolbar();
    const input = openMobileSearch(container);
    enterSearch(input, "旅行");

    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });

    expect(document.activeElement).not.toBe(input);
    expect(container.querySelector('[data-testid="gallery-mobile-search"]')).not.toBeNull();
  });

  it("collapses empty mobile search on blur", () => {
    const { container } = renderToolbar();
    const input = openMobileSearch(container);

    act(() => {
      input.blur();
    });

    expect(container.querySelector('[data-testid="gallery-mobile-search"]')).toBeNull();
  });

  it("collapses empty mobile search on Escape without requiring blur", () => {
    const { container } = renderToolbar();
    const input = openMobileSearch(container);

    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });

    expect(container.querySelector('[data-testid="gallery-mobile-search"]')).toBeNull();
  });

  it("invokes selection mode toggle once", () => {
    const onToggleSelectionMode = vi.fn();
    const { container } = renderToolbar(onToggleSelectionMode);
    const selectButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "选择",
    ) as HTMLButtonElement;

    act(() => {
      selectButton.click();
    });

    expect(onToggleSelectionMode).toHaveBeenCalledTimes(1);
  });

  it("disables the selection mode toggle while a batch action is in flight", () => {
    const onToggleSelectionMode = vi.fn();
    const { container } = renderToolbar(onToggleSelectionMode, true);
    const selectButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "选择",
    ) as HTMLButtonElement;

    expect(selectButton.disabled).toBe(true);

    act(() => {
      selectButton.click();
    });

    expect(onToggleSelectionMode).not.toHaveBeenCalled();
  });

  it("opens a closed filter panel before focusing the sort fieldset", () => {
    const { container, onOpen } = renderSortToolbar(false);

    clickMobileSort(container);

    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(container.querySelector("#gallery-sort-options"));
  });

  it("focuses an already-open sort fieldset without invoking the opener", () => {
    const { container, onOpen } = renderSortToolbar(true);

    clickMobileSort(container);

    expect(onOpen).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(container.querySelector("#gallery-sort-options"));
  });
});

describe("GalleryToolbar desktop panels", () => {
  it("shows only the options for the selected action and toggles it closed", () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return <GalleryToolbar
        query="" searchValue="" filteredCount={0} totalCount={0} activeFilterCount={0}
        hasActiveSelection={false} selectionMode={false}
        onSearchChange={() => undefined} onClearSearch={() => undefined}
        onToggleFilters={() => setOpen(value => !value)}
        onChangeSort={() => setOpen(true)} onChangeGroup={() => setOpen(true)}
        onClearFilters={() => undefined} onToggleSelectionMode={() => undefined}
        filtersOpen={open} urlState={{ q: "", sortOrder: "desc" }}
      />;
    }
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    mountedRoots.push(root);
    act(() => root.render(<Harness />));
    const button = (label: string) => Array.from(container.querySelectorAll("button")).find(
      item => item.textContent?.trim() === label,
    ) as HTMLButtonElement;
    act(() => button("排序").click());
    expect(container.querySelector('[data-gallery-section="sort"]')?.hasAttribute("hidden")).toBe(false);
    expect(container.querySelector('[data-gallery-section="filter"]')?.hasAttribute("hidden")).toBe(true);
    expect(container.querySelector('[data-gallery-section="group"]')?.hasAttribute("hidden")).toBe(true);
    act(() => button("分组").click());
    expect(container.querySelector('[data-gallery-section="group"]')?.hasAttribute("hidden")).toBe(false);
    expect(container.querySelector('[data-gallery-section="sort"]')?.hasAttribute("hidden")).toBe(true);
    act(() => button("筛选").click());
    expect(container.querySelector('[data-gallery-section="filter"]')?.hasAttribute("hidden")).toBe(false);
    expect(container.querySelector('[data-gallery-section="group"]')?.hasAttribute("hidden")).toBe(true);
    act(() => button("筛选").click());
    expect(container.querySelector("#gallery-filter-panel")).toBeNull();
  });
});
