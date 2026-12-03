"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState, type CSSProperties, type KeyboardEvent, type TouchEvent } from "react";
import styles from "./landing-page.module.css";

const photos = [
  { file: "shore", description: "在海边迎着风跑的孩子" },
  { file: "winter", description: "冬日里围着红围巾的人" },
  { file: "blossoms", description: "开满粉色花朵的院子" },
  { file: "lane", description: "骑车穿过老巷的人" },
  { file: "dinner", description: "暖灯下的一家人的晚饭" },
  { file: "sunset", description: "夕阳下还在海里玩的人" },
  { file: "cherries", description: "在水龙头下冲洗的樱桃" },
];

const halfWheel = Math.floor(photos.length / 2);

export function LandingPage() {
  const [{ active, wrapped }, setWheel] = useState({ active: 0, wrapped: -1 });
  const swipeOrigin = useRef<{ x: number; y: number } | null>(null);

  function turn(direction: -1 | 1) {
    setWheel(({ active }) => ({
      active: (active + direction + photos.length) % photos.length,
      // This frame crosses from one end of the visible arc to the other.
      wrapped: (active - direction * halfWheel + photos.length) % photos.length,
    }));
  }

  function handleKeys(event: KeyboardEvent<HTMLElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      turn(event.key === "ArrowLeft" ? -1 : 1);
    }
  }

  function handleTouchStart(event: TouchEvent<HTMLElement>) {
    const touch = event.touches.length === 1 ? event.touches[0] : undefined;
    swipeOrigin.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
  }

  function handleTouchEnd(event: TouchEvent<HTMLElement>) {
    const origin = swipeOrigin.current;
    swipeOrigin.current = null;
    if (!origin || event.touches.length) return;

    const touch = event.changedTouches[0];
    if (!touch) return;

    const x = touch.clientX - origin.x;
    const y = touch.clientY - origin.y;
    if (Math.abs(x) >= 45 && Math.abs(x) > Math.abs(y) * 1.4) {
      turn(x < 0 ? 1 : -1);
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link href="/" className={styles.wordmark}>NOIR PHOTO</Link>
        <Link href="/login" className={styles.login}>登录</Link>
      </header>

      <main id="main-content" tabIndex={-1}>
        <section
          className={styles.stage}
          aria-label="示例照片"
          onKeyDown={handleKeys}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={() => { swipeOrigin.current = null; }}
        >
          <div className={styles.artwork} aria-hidden="true">
            <div className={styles.track} />
            {photos.map(({ file }, index) => {
              const slot = (index - active + halfWheel + photos.length) % photos.length - halfWheel;
              return (
                <div
                  key={file}
                  className={styles.frame}
                  data-slot={slot}
                  data-wrapped={index === wrapped}
                  style={{ "--slot": slot, "--depth": photos.length - Math.abs(slot) } as CSSProperties}
                >
                  <div className={styles.photo}>
                    <Image src={`/landing/${file}.webp`} alt="" fill unoptimized loading="eager" />
                  </div>
                </div>
              );
            })}
          </div>
          <p className={styles.caption} aria-hidden="true">示例照片</p>
          <p role="status" className="sr-only">
            {photos[active].description}，{active + 1} / {photos.length}
          </p>

          <div className={styles.content}>
            <h1 className={styles.title}>
              <span>转一下，</span>
              <span>回到那天。</span>
            </h1>
            <p className={styles.description}>用相册留住你和家人的日常。</p>
            <div className={styles.actions}>
              <button type="button" className={styles.control} aria-label="上一张照片" onClick={() => turn(-1)}>
                <ChevronLeft aria-hidden="true" />
              </button>
              <Link href="/register" className={styles.primary}>
                开始存照片
                <ArrowRight aria-hidden="true" />
              </Link>
              <button type="button" className={styles.control} aria-label="下一张照片" onClick={() => turn(1)}>
                <ChevronRight aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
