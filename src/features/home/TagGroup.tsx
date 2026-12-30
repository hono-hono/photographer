"use client";

import Link from "next/link";
import { useState } from "react";
import { Lightbox } from "@/components/photo/Lightbox";
import { PhotoTile } from "@/components/photo/PhotoTile";
import { FadeIn } from "@/components/ui/FadeIn";
import { isDarkTheme } from "@/lib/tone";
import { tagGalleryHref } from "@/lib/works";
import type { ThemeTag, Work } from "@/types/content";
import styles from "./TagGroup.module.css";

/**
 * タグ1つ分。押すと拡大表示、「すべて見る」で Gallery の絞り込みへ。
 * - 黒いテーマ: 1枚目を画面の端まで広げ、残りを下に並べる（枠に合わせて切る。拡大表示では全体が見える）
 * - 白いテーマ: 余白をとり、大小の写真を互い違いに並べる（切らない）
 */
export function TagGroup({ theme, works }: { theme: ThemeTag; works: Work[] }) {
  const [index, setIndex] = useState<number | null>(null);
  const headingId = `theme-${theme.slug}`;
  const dark = isDarkTheme(theme.slug);

  return (
    <section
      aria-labelledby={headingId}
      className={`${styles.section} ${dark ? styles.dark : styles.light}`}
      data-dark-area={dark || undefined}
    >
      <FadeIn>
        <div className={styles.head}>
          <h3 id={headingId} className={styles.heading}>
            {theme.name}
            {theme.en && <span className={styles.en}>{theme.en}</span>}
          </h3>
          <Link href={tagGalleryHref(theme.slug)} className={styles.more}>
            すべて見る
            <span className="visually-hidden">（{theme.name}の写真）</span>
          </Link>
        </div>
        <div className={styles.photos}>
          {works.map((w, i) => (
            <figure key={w.slug} className={styles.photo}>
              <div className={styles.frame} style={{ "--r": w.photo.width / w.photo.height } as React.CSSProperties}>
                <PhotoTile
                  photo={w.photo}
                  label={`${w.photo.alt}を拡大して見る`}
                  sizes={dark && i === 0 ? "100vw" : undefined}
                  onClick={() => setIndex(i)}
                />
              </div>
              <figcaption className={styles.caption}>{w.title}</figcaption>
            </figure>
          ))}
        </div>
      </FadeIn>
      <Lightbox photos={works.map((w) => w.photo)} index={index} onChange={setIndex} onClose={() => setIndex(null)} />
    </section>
  );
}
