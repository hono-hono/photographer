/**
 * ビルドの直前に実行する（npm run build の prebuild）。設計書 8章。
 *
 * 1. Kuroco API から作品・実績・プロフィールを取得する（KUROCO_API_TOKEN がなければ dummy-photos/ を使う）
 * 2. 写真をダウンロードして長辺2400pxに縮小し、public/photos/ に保存する。幅と高さもここで読み取る
 * 3. ページが読み込むデータを .content/content.json に書き出す
 *
 * 問題（MVが10件でない、スラッグの重複など）があれば、内容を表示してビルドを止める。
 */
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import {
  fetchAchievements,
  fetchCategories,
  fetchMainVisual,
  fetchTags,
  fetchProfile,
  fetchWorks,
  kurocoConfigFromEnv,
} from "../src/lib/kuroco/client";
import {
  mapAchievements,
  mapCategories,
  mapMainVisual,
  mapProfile,
  mapTags,
  mapWorks,
  pickMainVisual,
  type MainVisualEntry,
  type ProfileSource,
  type WorkSource,
} from "../src/lib/kuroco/mappers";
import type { CategoryDef } from "../src/lib/categories";
import type { AchievementGroup, Photo, SiteContent, ThemeTag, Work } from "../src/types/content";
import { loadDummy } from "./dummy-content";

const ROOT = process.cwd();
const OUT_JSON = path.join(ROOT, ".content", "content.json");
const CACHE_JSON = path.join(ROOT, ".content", "images.json");
const PHOTO_DIR = path.join(ROOT, "public", "photos");
const LONG_EDGE = 2400;
const QUALITY = 80;
/** 一覧（MV・Gallery）用の小さい写真の長辺。拡大表示と作品詳細は LONG_EDGE を使う */
const THUMB_EDGE = 1200;
const CONCURRENCY = 4;

type ImageCache = Record<string, { version: string; width: number; height: number; thumbWidth?: number }>;

async function main() {
  const config = kurocoConfigFromEnv();
  const required = process.env.KUROCO_REQUIRED === "true";

  let categories: CategoryDef[];
  let works: WorkSource[];
  let profile: ProfileSource;
  let achievements: AchievementGroup[];
  let mvEntries: MainVisualEntry[];
  let themes: ThemeTag[];
  let source: SiteContent["source"];
  const errors: string[] = [];

  if (config) {
    console.log(`[content] Kuroco から取得します: ${config.baseUrl}/rcms-api/${config.apiId}/`);
    const [rawCategories, rawWorks, rawAchievements, rawProfile, rawMainVisual, rawTags] = await Promise.all([
      fetchCategories(config),
      fetchWorks(config),
      fetchAchievements(config),
      fetchProfile(config),
      fetchMainVisual(config),
      fetchTags(config),
    ]);
    const c = mapCategories(rawCategories);
    const t = mapTags(rawTags);
    const w = mapWorks(rawWorks, c.categories, t.tags);
    const a = mapAchievements(rawAchievements);
    const p = mapProfile(rawProfile);
    errors.push(...c.errors, ...t.errors, ...w.errors, ...a.errors, ...p.errors);
    categories = c.categories.map(({ slug, label }) => ({ slug, label }));
    works = w.works;
    achievements = a.groups;
    profile = p.profile!;
    mvEntries = mapMainVisual(rawMainVisual);
    themes = t.tags.map(({ slug, name, en }) => ({ slug, name, en }));
    source = "kuroco";
  } else {
    if (required) {
      fail(["KUROCO_API_TOKEN が設定されていません（GitHub の Settings → Secrets に登録してください）"]);
    }
    console.warn("[content] KUROCO_API_TOKEN がないため、dummy-photos/ のダミーデータで作ります");
    ({ categories, works, profile, achievements, mvEntries, themes } = loadDummy());
    source = "dummy";
  }

  const mv = pickMainVisual(mvEntries, works ?? []);
  errors.push(...mv.errors);
  if (errors.length) fail(errors);

  await mkdir(path.join(PHOTO_DIR, "works"), { recursive: true });
  await mkdir(path.join(PHOTO_DIR, "profile"), { recursive: true });
  const cache = await readCache();
  const nextCache: ImageCache = {};
  let processed = 0;

  const toPhoto = async (key: string, url: string, version: string, alt: string): Promise<Photo> => {
    const file = path.join(PHOTO_DIR, `${key}.jpg`);
    const thumbFile = path.join(PHOTO_DIR, `${key}.sm.jpg`);
    const hit = cache[key];
    let size: CachedSize;
    // thumbWidth が記録されていない古いキャッシュは、一覧用の写真を作るために作り直す（0 = 元が小さく不要）
    const thumbOk = hit?.thumbWidth === 0 || (!!hit?.thumbWidth && existsSync(thumbFile));
    if (hit && hit.version === version && existsSync(file) && thumbOk) {
      size = hit;
    } else {
      size = await resizeTo(await loadImage(url), file, thumbFile);
      processed += 1;
    }
    nextCache[key] = { version, ...size };
    const v = createHash("sha1").update(version).digest("hex").slice(0, 8);
    const photo: Photo = { src: `/photos/${key}.jpg?v=${v}`, width: size.width, height: size.height, alt };
    if (size.thumbWidth) photo.thumb = { src: `/photos/${key}.sm.jpg?v=${v}`, width: size.thumbWidth };
    return photo;
  };

  const siteWorks: Work[] = await mapLimit(works, CONCURRENCY, async (w) => ({
    slug: w.slug,
    category: w.category,
    title: w.title,
    tags: w.tags,
    photo: await toPhoto(`works/${w.slug}`, w.imageUrl, w.version, w.alt),
  }));
  const portrait = await toPhoto("profile/portrait", profile.portraitUrl, profile.version, profile.portraitAlt);

  await removeStale(nextCache);

  const content: SiteContent = {
    source,
    generatedAt: new Date().toISOString(),
    // 作品が1件もないカテゴリはタブに出さない
    categories: categories.filter((c) => siteWorks.some((w) => w.category === c.slug)),
    // 作品が1件もないタグは Themes に出さない
    themes: themes.filter((t) => siteWorks.some((w) => w.tags.includes(t.slug))),
    works: siteWorks,
    mainVisual: mv.slugs,
    profile: { lead: profile.lead, history: profile.history, portrait },
    achievements,
  };
  await mkdir(path.dirname(OUT_JSON), { recursive: true });
  await writeFile(OUT_JSON, JSON.stringify(content, null, 2));
  await writeFile(CACHE_JSON, JSON.stringify(nextCache, null, 2));
  console.log(
    `[content] カテゴリ ${content.categories.map((c) => c.label).join(" / ")}、作品 ${siteWorks.length} 件（MV ${mv.slugs.length} 件）、実績 ${achievements.reduce((n, g) => n + g.items.length, 0)} 行。写真の縮小 ${processed} 枚（残りは前回のものを使用）`,
  );
}

async function loadImage(url: string): Promise<Buffer> {
  if (!/^https?:\/\//.test(url)) return readFile(url);
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url);
    if (res.ok) return Buffer.from(await res.arrayBuffer());
    if (attempt >= 3) throw new Error(`写真をダウンロードできませんでした (${res.status}): ${url}`);
    await new Promise((r) => setTimeout(r, 1000 * attempt));
  }
}

type CachedSize = { width: number; height: number; thumbWidth?: number };

async function resizeTo(input: Buffer, file: string, thumbFile: string): Promise<CachedSize> {
  const info = await sharp(input)
    .rotate() // 縦横の向き情報（EXIF）を反映
    .resize({ width: LONG_EDGE, height: LONG_EDGE, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: QUALITY, mozjpeg: true })
    .toFile(file);
  // 一覧用の小さい写真（元が十分に小さければ作らない）
  if (Math.max(info.width, info.height) <= THUMB_EDGE * 1.2) {
    await rm(thumbFile, { force: true });
    return { width: info.width, height: info.height, thumbWidth: 0 };
  }
  const thumb = await sharp(file)
    .resize({ width: THUMB_EDGE, height: THUMB_EDGE, fit: "inside" })
    .jpeg({ quality: QUALITY, mozjpeg: true })
    .toFile(thumbFile);
  return { width: info.width, height: info.height, thumbWidth: thumb.width };
}

async function readCache(): Promise<ImageCache> {
  try {
    return JSON.parse(await readFile(CACHE_JSON, "utf8")) as ImageCache;
  } catch {
    return {};
  }
}

/** 削除・スラッグ変更された作品の古い写真を消す */
async function removeStale(keep: ImageCache) {
  for (const dir of ["works", "profile"]) {
    for (const name of await readdir(path.join(PHOTO_DIR, dir))) {
      const key = `${dir}/${name.replace(/(\.sm)?\.jpg$/, "")}`;
      if (!keep[key]) await rm(path.join(PHOTO_DIR, dir, name));
    }
  }
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        results[i] = await fn(items[i]);
      }
    }),
  );
  return results;
}

function fail(errors: string[]): never {
  console.error("\n[content] Kuroco のデータに問題があるため、ビルドを止めました。\n");
  for (const e of errors) console.error(`  - ${e}`);
  console.error("");
  process.exit(1);
}

main().catch((error) => {
  console.error("[content] データの取得に失敗しました");
  console.error(error);
  process.exit(1);
});
