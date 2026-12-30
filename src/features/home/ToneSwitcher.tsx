"use client";

import { useEffect } from "react";
import { isInDarkArea } from "@/lib/tone";

/**
 * data-dark-area の付いた区間が画面の中ほどにある間、ページ全体を黒にする。
 * 色そのものは tokens.css の :root[data-tone="dark"]。JavaScript が動かないときは白のまま読める。
 */
export function ToneSwitcher() {
  useEffect(() => {
    const root = document.documentElement;
    const areas = Array.from(document.querySelectorAll<HTMLElement>("[data-dark-area]"));
    if (areas.length === 0) return;
    const update = () => {
      // 拡大表示の間は変えない（閉じたときに色が動いて見えるのを防ぐ）
      if (document.querySelector("dialog[open]")) return;
      const dark = areas.some((el) => isInDarkArea(el.getBoundingClientRect(), window.innerHeight));
      if (dark) root.dataset.tone = "dark";
      else delete root.dataset.tone;
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      delete root.dataset.tone; // 他のページは白
    };
  }, []);
  return null;
}
