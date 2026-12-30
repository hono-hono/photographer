/** 背景を黒にして見せるテーマ（Kuroco のタグのスラッグ）。暗い写真が多いテーマを入れる */
const DARK_THEMES: readonly string[] = ["old-things"];

export function isDarkTheme(slug: string): boolean {
  return DARK_THEMES.includes(slug);
}

/**
 * 黒い区間が画面の中ほどにあるか。top・bottom は画面の上端からの距離。
 * 次の見出しが黒いうちに見え始めないよう、入りより早めに白へ戻す。
 */
export function isInDarkArea({ top, bottom }: { top: number; bottom: number }, viewportHeight: number): boolean {
  return top < viewportHeight * 0.55 && bottom > viewportHeight * 0.8;
}
