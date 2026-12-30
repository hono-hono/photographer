import type { ThemeTag, Work } from "@/types/content";
import { TagGroup } from "./TagGroup";

/** 得意なテーマ（Kuroco のタグ「Themes」）。タグごとに新しい作品を4枚 */
export function Themes({ themes }: { themes: (ThemeTag & { works: Work[] })[] }) {
  if (themes.length === 0) return null;
  return (
    <section aria-labelledby="themes">
      <h2 id="themes" className="visually-hidden">
        得意なテーマ
      </h2>
      {themes.map((t) => (
        <TagGroup key={t.slug} theme={t} works={t.works} />
      ))}
    </section>
  );
}
