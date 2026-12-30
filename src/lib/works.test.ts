import { describe, expect, it } from "vitest";
import { parseCategoryFilter, parseGalleryFilter, tagFilter, type Category } from "./categories";
import { filterWorks, galleryHref, getNeighbors, tagGalleryHref, workHref } from "./works";

const w = (slug: string, category: Category) => ({ slug, category });
const works = [w("a", "works"), w("b", "family"), w("c", "works"), w("d", "anniversary"), w("e", "works")];

describe("filterWorks", () => {
  it("all はすべて", () => expect(filterWorks(works, "all")).toHaveLength(5));
  it("カテゴリで絞り込む", () => expect(filterWorks(works, "works").map((x) => x.slug)).toEqual(["a", "c", "e"]));
});

describe("getNeighbors", () => {
  it("同じカテゴリの中で前後を返す", () => {
    const n = getNeighbors(works, "c", "works");
    expect(n.prev?.slug).toBe("a");
    expect(n.next?.slug).toBe("e");
  });
  it("All では全作品の並びで前後を返す", () => {
    const n = getNeighbors(works, "c", "all");
    expect(n.prev?.slug).toBe("b");
    expect(n.next?.slug).toBe("d");
  });
  it("端ではループしない", () => {
    expect(getNeighbors(works, "a", "works").prev).toBeNull();
    expect(getNeighbors(works, "e", "works").next).toBeNull();
  });
  it("カテゴリが合わないときは All で探す", () => {
    const n = getNeighbors(works, "b", "works");
    expect(n.filter).toBe("all");
    expect(n.prev?.slug).toBe("a");
  });
});

describe("parseCategoryFilter", () => {
  it("不正な値や指定なしは all", () => {
    const cats = [
      { slug: "works", label: "Works" },
      { slug: "family", label: "Family" },
    ];
    expect(parseCategoryFilter(null, cats)).toBe("all");
    expect(parseCategoryFilter("WORKS", cats)).toBe("all");
    expect(parseCategoryFilter("family", cats)).toBe("family");
    expect(parseCategoryFilter("travel", cats)).toBe("all");
  });
});

describe("テーマのタブ", () => {
  const tagged = [
    { ...w("a", "works"), tags: ["old-things"] },
    { ...w("b", "works"), tags: [] },
    { ...w("c", "family"), tags: ["old-things", "daily-life"] },
  ];
  const cats = [{ slug: "works", label: "Works" }];
  const tags = [{ slug: "old-things" }, { slug: "works" }];

  it("テーマで絞り込み、前後もその中だけ", () => {
    expect(filterWorks(tagged, tagFilter("old-things")).map((x) => x.slug)).toEqual(["a", "c"]);
    expect(getNeighbors(tagged, "a", tagFilter("old-things")).next?.slug).toBe("c");
  });

  it("URL から選ぶ。tag を優先し、知らないタグは使わない", () => {
    expect(parseGalleryFilter("?tag=old-things", cats, tags)).toBe(tagFilter("old-things"));
    expect(parseGalleryFilter("?category=works&tag=old-things", cats, tags)).toBe(tagFilter("old-things"));
    expect(parseGalleryFilter("?category=works&tag=unknown", cats, tags)).toBe("works");
    expect(parseGalleryFilter("", cats, tags)).toBe("all");
  });

  it("カテゴリと同じスラッグのテーマも混ざらない", () => {
    expect(parseGalleryFilter("?tag=works", cats, tags)).not.toBe(parseGalleryFilter("?category=works", cats, tags));
  });

  it("URL を作る", () => {
    expect(tagGalleryHref("old-things")).toBe("/gallery?tag=old-things");
    expect(galleryHref("works")).toBe("/gallery?category=works");
    expect(workHref("a", tagFilter("old-things"))).toBe("/gallery/a?tag=old-things");
  });
});

describe("workHref", () => {
  it("All のときはクエリを付けない", () => {
    expect(workHref("a", "all")).toBe("/gallery/a");
    expect(workHref("a", "family")).toBe("/gallery/a?category=family");
  });
});
