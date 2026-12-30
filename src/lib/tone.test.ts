import { describe, expect, it } from "vitest";
import { isDarkTheme, isInDarkArea } from "./tone";

describe("isDarkTheme", () => {
  it("「古い」だけ黒くする", () => {
    expect(isDarkTheme("old-things")).toBe(true);
    expect(isDarkTheme("daily-life")).toBe(false);
  });
});

describe("isInDarkArea（画面の高さ 1000）", () => {
  it("下から入り始めただけでは白のまま", () => {
    expect(isInDarkArea({ top: 700, bottom: 3000 }, 1000)).toBe(false);
  });

  it("中ほどまで来たら黒", () => {
    expect(isInDarkArea({ top: 500, bottom: 2800 }, 1000)).toBe(true);
    expect(isInDarkArea({ top: -1000, bottom: 1300 }, 1000)).toBe(true);
  });

  it("次のテーマが見え始めたら白に戻す", () => {
    expect(isInDarkArea({ top: -1600, bottom: 700 }, 1000)).toBe(false);
  });
});
