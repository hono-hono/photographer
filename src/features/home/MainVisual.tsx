"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Lightbox } from "@/components/photo/Lightbox";
import { withBase } from "@/lib/site";
import type { Photo, Work } from "@/types/content";
import styles from "./MainVisual.module.css";

/** 1枚を見せる時間（ミリ秒） */
const INTERVAL = 6000;

/**
 * 写真が実際に表示される幅。枠いっぱいに広げて切るため、横長の写真は画面幅より広く表示される。
 * 枠の高さは MainVisual.module.css の .mv と合わせる（SP: 画面幅の 5/4、PC: 画面の高さ）
 */
function coverSizes({ width, height }: Photo): string {
  const ratio = (width / height).toFixed(3);
  return `(max-width: 767px) max(100vw, calc(min(125vw, 100vh) * ${ratio})), max(100vw, calc(min(100vh, 1200px) * ${ratio}))`;
}

/**
 * 画面幅いっぱいの MV（2026-11-19 のデザイン）。
 * - 写真は枠いっぱいにトリミングして見せる（中央基準。押すと全体を拡大表示）
 * - 6秒ごとにゆっくり切り替え。点を押すとその写真へ
 * - マウスを乗せている間・キーボードで触っている間・タブが裏にある間・
 *   「動きを減らす」設定のときは自動で切り替えない
 * - 次の写真は先に読み込み、読み終わってから切り替える（切り替え中に地の色が見えないように）
 * - 写真を押すと拡大表示（前後移動は MV の写真の中だけ）
 */
export function MainVisual({ works }: { works: Work[] }) {
  const [current, setCurrent] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [requested, setRequested] = useState<ReadonlySet<number>>(() => new Set([0]));
  const imgs = useRef<(HTMLImageElement | null)[]>([]);
  const photos = works.map((w) => w.photo);
  const count = works.length;
  const next = (current + 1) % count;

  // 1枚目の表示を遅らせないよう、2枚目以降の先読みはページの読み込みが済んでから
  useEffect(() => {
    const done = () => setLoaded(true);
    if (document.readyState === "complete") done();
    else window.addEventListener("load", done, { once: true });
    return () => window.removeEventListener("load", done);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const paused = hovered || focused || reduced || lightbox !== null || count < 2;

  // 10枚を一度に読まず、表示中と次の1枚だけを読む（loading="lazy" では、重なった写真が全部読まれるため）
  useEffect(() => {
    setRequested((prev) => new Set([...prev, current, ...(loaded ? [next] : [])]));
  }, [loaded, current, next]);

  useEffect(() => {
    // current が変わるたびに数え直す（点を押したときも6秒見せる）
    if (paused || !loaded) return;
    let cancelled = false;
    let timer = 0;
    const advance = async () => {
      // 読み込みに失敗した写真で止まらないよう、エラーのときも先へ進む
      await imgs.current[next]?.decode().catch(() => undefined);
      if (cancelled) return;
      if (document.hidden) timer = window.setTimeout(advance, INTERVAL);
      else setCurrent(next);
    };
    timer = window.setTimeout(advance, INTERVAL);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [paused, loaded, current, next]);

  const onBlur = useCallback((e: React.FocusEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
  }, []);

  if (count === 0) return null;

  return (
    <section
      className={styles.mv}
      data-mv
      aria-roledescription="カルーセル"
      aria-label="代表作"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={onBlur}
    >
      <div className={styles.slides}>
        {works.map((w, i) => {
          const active = i === current;
          const load = active || requested.has(i);
          return (
            <button
              key={w.slug}
              type="button"
              className={styles.slide}
              data-active={active || undefined}
              aria-hidden={!active}
              tabIndex={active ? 0 : -1}
              aria-label={`${w.photo.alt}を拡大して見る（${i + 1} / ${count}）`}
              onClick={() => setLightbox(i)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- 静的書き出しのため */}
              <img
                ref={(el) => {
                  imgs.current[i] = el;
                }}
                className={styles.img}
                src={load ? withBase(w.photo.src) : undefined}
                srcSet={
                  load && w.photo.thumb
                    ? `${withBase(w.photo.thumb.src)} ${w.photo.thumb.width}w, ${withBase(w.photo.src)} ${w.photo.width}w`
                    : undefined
                }
                sizes={w.photo.thumb ? coverSizes(w.photo) : undefined}
                alt=""
                width={w.photo.width}
                height={w.photo.height}
                loading="eager"
                fetchPriority={i === 0 ? "high" : undefined}
                decoding="async"
              />
            </button>
          );
        })}
      </div>

      {count > 1 && (
        <div className={styles.dots}>
          {works.map((w, i) => (
            <button
              key={w.slug}
              type="button"
              className={styles.dot}
              aria-label={`${i + 1}枚目の写真を表示`}
              aria-current={i === current || undefined}
              onClick={() => setCurrent(i)}
            >
              <span className={styles.bar} />
            </button>
          ))}
        </div>
      )}

      <Lightbox photos={photos} index={lightbox} onChange={setLightbox} onClose={() => setLightbox(null)} />
    </section>
  );
}
