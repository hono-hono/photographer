/** Kuroco API（API 2「hono build」）から返ってくる生のデータの型。OpenAPI の定義に合わせている */

export type KurocoSelect<K extends string = string> = { key: K; label: string } | null;

export type KurocoFile = {
  id?: string;
  url?: string;
  url_org?: string;
  desc?: string;
} | null;

type KurocoBase = {
  topics_id: number;
  subject: string;
  slug?: string | null;
  update_ymdhi?: string;
};

export type KurocoWork = KurocoBase & {
  /** 標準のカテゴリ（作品のカテゴリ ID） */
  contents_type?: number | string | null;
  contents_type_nm?: string;
  photo?: KurocoFile;
  alt?: string;
  /** 作品に付けたタグ（works エンドポイントの get_tag_flg で返る） */
  tags?: { tag_id: number | string; tag_nm?: string; tag_category_id?: number | string }[] | null;
};

/** タグカテゴリ「Themes」（ID 5）のタグ。項目1 = 英語名、項目2 = スラッグ */
export type KurocoTag = {
  tag_id: number | string;
  tag_nm: string;
  ext_col_01?: string | null;
  ext_col_02?: string | null;
  weight?: number | string | null;
  tag_weight?: number | string | null;
};

/** コンテンツ定義「MV」（ID 10）の1件。work に選んだ作品が入る */
export type KurocoMainVisual = KurocoBase & {
  work?: { module_type?: string; module_id?: number | string | null; label?: string } | null;
};

export type KurocoCategory = {
  topics_category_id: number | string;
  category_nm: string;
  slug?: string | null;
  category_weight?: number | string | null;
};

export type KurocoAchievement = KurocoBase & {
  group?: KurocoSelect;
  /** 旧・時期のテキスト。いまは「現在」と書いた行だけ使う（日付は ymd） */
  period?: string;
  /** 日付（Kuroco 標準）。「2025/05/01」の形。サイトには年月だけ出す */
  ymd?: string;
};

export type KurocoProfile = KurocoBase & {
  lead?: string;
  history?: string;
  portrait?: KurocoFile;
  portrait_alt?: string;
};

export type KurocoList<T> = {
  list: T[];
  pageInfo?: { totalCnt?: number; perPage?: number; totalPageCnt?: number };
  errors?: unknown[];
};
