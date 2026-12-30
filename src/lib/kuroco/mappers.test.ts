import { describe, expect, it } from "vitest";
import {
  decodeEntities,
  achievementDate,
  mapAchievements,
  periodRank,
  mapCategories,
  mapMainVisual,
  mapProfile,
  mapTags,
  mapWorks,
  pickMainVisual,
} from "./mappers";
import type { KurocoWork } from "./types";

const work = (id: number, over: Partial<KurocoWork> = {}): KurocoWork => ({
  topics_id: id,
  subject: `作品${id}`,
  slug: `place-${String(id).padStart(2, "0")}`,
  contents_type: 15,
  photo: { url: `https://example.com/${id}.jpg` },
  alt: "説明",
  ...over,
});

const CATS = [
  { id: 15, slug: "works" },
  { id: 18, slug: "family" },
];

describe("mapCategories", () => {
  it("表示順（大きい順）に並べ、同じなら登録順", () => {
    const { categories, errors } = mapCategories([
      { topics_category_id: 19, category_nm: "Anniversary", slug: "anniversary", category_weight: 10 },
      { topics_category_id: 15, category_nm: "Works", slug: "works", category_weight: 30 },
      { topics_category_id: 18, category_nm: "Family", slug: "family", category_weight: 20 },
      { topics_category_id: 20, category_nm: "Travel", slug: "travel", category_weight: 10 },
    ]);
    expect(errors).toEqual([]);
    expect(categories.map((c) => c.slug)).toEqual(["works", "family", "anniversary", "travel"]);
    expect(categories[0]).toEqual({ id: 15, slug: "works", label: "Works" });
  });

  it("スラッグの空欄・形式・重複・all を知らせる", () => {
    const { errors } = mapCategories([
      { topics_category_id: 1, category_nm: "A", slug: "" },
      { topics_category_id: 2, category_nm: "B", slug: "b-c" },
      { topics_category_id: 3, category_nm: "C", slug: "all" },
      { topics_category_id: 4, category_nm: "D", slug: "dup" },
      { topics_category_id: 5, category_nm: "E", slug: "dup" },
    ]);
    expect(errors).toHaveLength(4);
  });

  it("カテゴリが1つもなければ知らせる", () => {
    expect(mapCategories([]).errors[0]).toMatch(/1つもありません/);
  });
});

describe("mapWorks", () => {
  it("正しい作品を変換する", () => {
    const { works, errors } = mapWorks([work(1)], CATS);
    expect(errors).toEqual([]);
    expect(works[0]).toMatchObject({ id: 1, slug: "place-01", category: "works", title: "作品1", alt: "説明" });
  });

  it("カテゴリ ID をスラッグに変える", () => {
    expect(mapWorks([work(1, { contents_type: 18 })], CATS).works[0].category).toBe("family");
  });

  it("カテゴリが選ばれていない作品を知らせる", () => {
    expect(mapWorks([work(1, { contents_type: null })], CATS).errors[0]).toMatch(/選ばれていません/);
  });

  it("代替テキストが空ならカテゴリ名で補う", () => {
    const { works, errors } = mapWorks([work(1, { alt: "  " })], CATS);
    expect(errors).toEqual([]);
    expect(works[0].alt).toMatch(/^hono の写真（.+）$/);
  });

  it("スラッグの重複・形式、カテゴリ、写真の欠けを知らせる", () => {
    const { errors } = mapWorks(
      [
        work(1),
        work(2, { slug: "place-01" }),
        work(3, { slug: "Place 03" }),
        work(5, { contents_type: 99, contents_type_nm: "非公開" }),
        work(6, { photo: null }),
      ],
      CATS,
    );
    expect(errors).toHaveLength(4);
    expect(errors.join("\n")).toMatch(/重複/);
    expect(errors.join("\n")).toMatch(/英小文字/);
    expect(errors.join("\n")).toMatch(/カテゴリ/);
    expect(errors.join("\n")).toMatch(/写真/);
  });
});

describe("mapMainVisual / pickMainVisual", () => {
  const works = Array.from({ length: 12 }, (_, i) => ({ id: i + 1, slug: `s${i + 1}` }));
  const ten = Array.from({ length: 10 }, (_, i) => ({ label: `MV ${i + 1}`, workId: 10 - i }));

  it("MV に登録した順で並べる", () => {
    const { slugs, errors } = pickMainVisual(ten, works);
    expect(errors).toEqual([]);
    expect(slugs.slice(0, 2)).toEqual(["s10", "s9"]);
  });

  it("Kuroco の関連項目から作品の topics_id を取り出す", () => {
    const entries = mapMainVisual([
      { topics_id: 32, subject: "MV 1", work: { module_type: "topics", module_id: 3, label: "水族館" } },
      { topics_id: 33, subject: "MV 2", work: null },
    ]);
    expect(entries).toEqual([
      { label: "MV 1", workId: 3 },
      { label: "MV 2", workId: null },
    ]);
  });

  it("10件でなければ知らせる", () => {
    expect(pickMainVisual(ten.slice(0, 9), works).errors[0]).toMatch(/9 件/);
  });

  it("作品の未選択・非公開・重なりを知らせる", () => {
    const bad = [
      ...ten.slice(0, 7),
      { label: "空", workId: null },
      { label: "非公開", workId: 99 },
      { label: "重なり", workId: 10 },
    ];
    const errors = pickMainVisual(bad, works).errors.join("\n");
    expect(errors).toMatch(/選ばれていません/);
    expect(errors).toMatch(/非公開/);
    expect(errors).toMatch(/同じ作品/);
  });
});

describe("mapAchievements", () => {
  it("区分ごとにまとめ、区分は決まった順に並べる", () => {
    const { groups, errors } = mapAchievements([
      { topics_id: 1, subject: "資格A", group: { key: "qualifications", label: "資格" } },
      { topics_id: 2, subject: "賞B", group: { key: "awards", label: "受賞・選出" }, period: "2025年5月" },
    ]);
    expect(errors).toEqual([]);
    expect(groups.map((g) => g.key)).toEqual(["awards", "qualifications"]);
    expect(groups[0].items[0]).toEqual({ date: "2025年5月", text: "賞B" });
    expect(groups[1].items[0]).toEqual({ text: "資格A" });
  });
});

describe("実績のリンク（任意）", () => {
  const row = (link_url?: string | null) =>
    mapAchievements([{ topics_id: 1, subject: "賞", group: { key: "awards", label: "受賞・選出" }, link_url }]);

  it("URL があるときだけ付ける。文字参照は戻す", () => {
    expect(row("https://example.com/?a=1&amp;b=2").groups[0].items[0]).toEqual({
      text: "賞",
      url: "https://example.com/?a=1&b=2",
    });
    for (const empty of [undefined, null, "", " "]) expect(row(empty).groups[0].items[0]).toEqual({ text: "賞" });
  });

  it("https:// などで始まらないものは知らせる", () => {
    for (const bad of ["example.com", "javascript:alert(1)", "https://"])
      expect(row(bad).errors[0]).toMatch(/リンク.*https/);
  });
});

describe("実績の日付（時期欄の日付から年月だけ）", () => {
  it("日付を「2025年5月」にし、日は出さない", () => {
    expect(achievementDate({ period: "2025-05-01" })).toBe("2025年5月");
    expect(achievementDate({ period: "2023-05-01T00:00:00+09:00" })).toBe("2023年5月");
    expect(achievementDate({ period: "2023/12/31" })).toBe("2023年12月");
  });

  it("旧い文字の時期はそのまま。空は空", () => {
    expect(achievementDate({ period: "2026年10月" })).toBe("2026年10月");
    expect(achievementDate({ period: "現在" })).toBe("現在");
    expect(achievementDate({ period: "" })).toBe("");
    expect(achievementDate({})).toBe("");
  });

  it("並び：日付の新しい順（受賞・選出）", () => {
    const row = (id: number, text: string, period: string) => ({
      topics_id: id,
      subject: text,
      group: { key: "awards", label: "受賞・選出" },
      period,
    });
    const { groups } = mapAchievements([
      row(1, "古", "2023-10-01"),
      row(2, "新", "2026-10-01"),
      row(3, "文字", "2025年5月"),
      row(4, "中", "2025-10-01"),
    ]);
    expect(groups[0].items.map((i) => [i.text, i.date])).toEqual([
      ["新", "2026年10月"],
      ["中", "2025年10月"],
      ["文字", "2025年5月"],
      ["古", "2023年10月"],
    ]);
  });
});

describe("受賞・選出の並び", () => {
  const award = (id: number, subject: string, period?: string) => ({
    topics_id: id,
    subject,
    group: { key: "awards", label: "受賞・選出" },
    ...(period === undefined ? {} : { period }),
  });

  it("年月の新しい順。時期がない行は最後（登録順）", () => {
    const { groups } = mapAchievements([
      award(1, "A", "2023年10月"),
      award(2, "B"),
      award(3, "C", "2026年10月"),
      award(4, "D", "2025年5月"),
      award(5, "E", ""),
      award(6, "F", "2025年10月"),
    ]);
    expect(groups[0].items.map((i) => i.text)).toEqual(["C", "F", "D", "A", "B", "E"]);
  });

  it("同じ年月は登録順のまま", () => {
    const { groups } = mapAchievements([award(1, "A", "2025年5月"), award(2, "B", "2025年5月")]);
    expect(groups[0].items.map((i) => i.text)).toEqual(["A", "B"]);
  });

  it("講演・活動と資格は登録順のまま", () => {
    const { groups } = mapAchievements([
      { topics_id: 1, subject: "古い", group: { key: "talks", label: "講演・活動" }, period: "2020年1月" },
      { topics_id: 2, subject: "新しい", group: { key: "talks", label: "講演・活動" }, period: "現在" },
    ]);
    expect(groups[0].items.map((i) => i.text)).toEqual(["古い", "新しい"]);
  });

  it("periodRank: 年月・年だけ・現在・読めない", () => {
    expect(periodRank("2025年5月")).toBeGreaterThan(periodRank("2024年12月")!);
    expect(periodRank("2025年")).toBe(2025 * 12 + 12);
    expect(periodRank("２０２５年５月")).toBe(2025 * 12 + 5);
    expect(periodRank("現在")).toBeGreaterThan(periodRank("2099年12月")!);
    expect(periodRank("")).toBeNull();
    expect(periodRank("未定")).toBeNull();
  });
});

describe("mapProfile", () => {
  it("欠けている項目を知らせる", () => {
    expect(mapProfile([{ topics_id: 1, subject: "p", lead: "a" }]).errors).toHaveLength(3);
    expect(mapProfile([]).errors[0]).toMatch(/1件も/);
  });
});

describe("decodeEntities", () => {
  it("文字参照を戻す", () => {
    expect(decodeEntities("TODAY&#039;S &amp; &lt;b&gt;")).toBe("TODAY'S & <b>");
  });
});

describe("mapTags / 作品のタグ", () => {
  const raw = [
    { tag_id: 3, tag_nm: "人の営み", ext_col_01: "Daily life", ext_col_02: "daily-life", weight: 20 },
    { tag_id: 2, tag_nm: "廃墟", ext_col_01: "Ruins", ext_col_02: "ruins", weight: 30 },
    { tag_id: 9, tag_nm: "空", ext_col_01: "", ext_col_02: "" },
  ];

  it("並び順の大きい順にし、スラッグが空のタグを知らせる", () => {
    const { tags, errors } = mapTags(raw);
    expect(tags.map((t) => t.slug)).toEqual(["ruins", "daily-life"]);
    expect(tags[0]).toMatchObject({ name: "廃墟", en: "Ruins" });
    expect(errors[0]).toMatch(/スラッグ/);
  });

  it("作品に付いたタグをスラッグにする（Themes 以外のタグは無視）", () => {
    const { tags } = mapTags(raw);
    const { works } = mapWorks([work(1, { tags: [{ tag_id: 2 }, { tag_id: 99 }] })], CATS, tags);
    expect(works[0].tags).toEqual(["ruins"]);
  });
});
