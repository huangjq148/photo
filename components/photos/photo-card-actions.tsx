"use client";

import React, { type ComponentProps } from "react";
import { Check, Ellipsis } from "lucide-react";
import { Menu } from "@/components/ui/menu";

const revealOnHover =
  "[@media(hover:hover)_and_(pointer:fine)]:opacity-0 [@media(hover:hover)_and_(pointer:fine)]:group-hover:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:group-focus-within:opacity-100";

type PhotoCardActionsProps = {
  photoName: string;
  selected: boolean;
  onSelect: () => void;
  menuItems: NonNullable<ComponentProps<typeof Menu>["items"]>;
  selectionMode?: boolean;
  selectionDisabled?: boolean;
  hideSelectionOnSmallScreens?: boolean;
  revealMenuOnHover?: boolean;
};

export function PhotoCardActions({
  photoName,
  selected,
  onSelect,
  menuItems,
  selectionMode,
  selectionDisabled,
  hideSelectionOnSmallScreens,
  revealMenuOnHover,
}: PhotoCardActionsProps) {
  return (
    <>
      <div
        data-photo-select-control=""
        className={`absolute left-3 top-3 z-20 opacity-100 transition ${selectionMode
          ? "block"
          : `${hideSelectionOnSmallScreens ? "hidden sm:block" : "block"} ${revealOnHover}`
        }`}
      >
        <button
          type="button"
          data-photo-selection-control-button=""
          disabled={selectionDisabled}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onSelect();
          }}
          className={`inline-flex h-11 w-11 items-center justify-center rounded-full border backdrop-blur transition disabled:cursor-not-allowed disabled:opacity-60 ${
            selected ? "border-blue-500 bg-blue-500 text-white" : "noir-glass-chip text-[var(--text)]"
          }`}
          aria-pressed={selected}
          aria-label={`${selected ? "取消选择" : "选择"} ${photoName}`}
        >
          <Check aria-hidden="true" size={16} className={selected ? "opacity-100" : "opacity-45"} />
        </button>
      </div>

      {!selectionMode ? (
        <div
          className={`absolute right-3 top-3 z-20 opacity-100 transition ${revealMenuOnHover
            ? "[@media(hover:hover)_and_(pointer:fine)]:pointer-events-none [@media(hover:hover)_and_(pointer:fine)]:opacity-0 group-hover:[@media(hover:hover)_and_(pointer:fine)]:pointer-events-auto group-hover:[@media(hover:hover)_and_(pointer:fine)]:opacity-100 group-focus-within:[@media(hover:hover)_and_(pointer:fine)]:pointer-events-auto group-focus-within:[@media(hover:hover)_and_(pointer:fine)]:opacity-100"
            : ""
          }`}
        >
          <Menu label="更多操作" triggerContent={<Ellipsis aria-hidden="true" size={16} />} items={menuItems} />
        </div>
      ) : null}
    </>
  );
}
