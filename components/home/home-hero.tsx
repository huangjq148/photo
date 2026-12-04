/* eslint-disable @next/next/no-img-element */

import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { OnThisDayMemory } from "@/lib/memory/dashboard";
import { resolveDisplayName } from "@/lib/media/display-name";

export function HomeHero({ user }: { user: { nickname: string } }) {
  return (
    <header className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-[var(--border)] pb-4">
      <h1 className="min-w-0 break-words text-xl font-bold tracking-tight text-[var(--text)] sm:text-3xl">
        欢迎回来，{user.nickname}
      </h1>
      <Link
        href="/albums"
        className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-strong)] px-4 text-sm font-semibold text-[var(--text)] transition hover:bg-white/[0.08]"
      >
        进入相册 <ArrowUpRight aria-hidden="true" size={16} />
      </Link>
    </header>
  );
}

export function HomeMemoryPreview({ memory }: { memory: OnThisDayMemory }) {
  if (memory.items.length === 0) return null;

  return (
    <section aria-labelledby="home-memory-title" className="noir-glass-panel mx-auto max-w-5xl rounded-2xl p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4">
        <div>
          <h2 id="home-memory-title" className="text-lg font-bold text-[var(--text)]">今天的回忆</h2>
          <p className="text-sm text-[var(--muted)]">{memory.title}</p>
        </div>
        <Link href="/memory" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--film)] hover:underline">
          查看回忆 <ArrowUpRight aria-hidden="true" size={16} />
        </Link>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {memory.items.slice(0, 3).map((photo) => (
          <img
            key={photo.id}
            src={photo.thumbnailUrl}
            alt={resolveDisplayName(photo.displayName, photo.originalName)}
            className="aspect-square w-full rounded-lg object-cover sm:aspect-video"
            loading="lazy"
          />
        ))}
      </div>
    </section>
  );
}
