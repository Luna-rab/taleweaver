import { type CardFilter, RARITY_NAMES } from "@/infrastructure/http/card-filter";

/** 条件の欄の見出し。 */
export const FILTER_LABELS = {
  name: "名前",
  text: "効果文",
  element: "属性",
  class: "クラス",
  type: "タイプ",
  subtype: "サブタイプ",
  costType: "コストの種類",
  cost: "コスト",
  level: "レベル",
  life: "ライフ",
  power: "パワー",
  durability: "耐久",
  speed: "速さ",
  set: "セット",
  rarity: "レアリティ",
  illustrator: "イラストレーター",
} as const satisfies Record<Exclude<keyof CardFilter, "costX">, string>;

/** 取得元の大文字の値を、カードに印刷された書き方（Fire、Greater Boon）にする。 */
export const titleCase = (v: string) =>
  v.toLowerCase().replace(/(^|\s)\S/g, (head) => head.toUpperCase());

export const costTypeName = (v: string) => (v === "none" ? "なし" : titleCase(v));

export const rarityName = (v: number) => RARITY_NAMES[v] ?? String(v);
