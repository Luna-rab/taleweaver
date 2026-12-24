import type { TFunction } from "i18next";

import { type CardFilter, type Range, RARITY_NAMES } from "@/infrastructure/http/card-filter";

/** 条件の欄。コストを X に絞る costX は、コストの欄に含める。 */
export type CardFilterField = Exclude<keyof CardFilter, "costX">;

/**
 * 欄の見出し。カードとルールの用語なので、画面の言語によらず原文の英語で出し、translation.json に置かない。
 * 用語は総合ルールの Parts of a Card と Border Information に合わせる。
 */
export const FIELD_NAMES: Record<CardFilterField, string> = {
  name: "Name",
  text: "Rules text",
  element: "Element",
  class: "Class",
  type: "Type",
  subtype: "Subtype",
  costType: "Cost type",
  cost: "Cost",
  level: "Level",
  life: "Life",
  power: "Power",
  durability: "Durability",
  speed: "Speed",
  set: "Set",
  rarity: "Rarity",
  illustrator: "Illustrator",
};

/** 取得元の大文字の値を、カードに印刷された書き方（Fire、Greater Boon）にする。 */
export const titleCase = (v: string) =>
  v.toLowerCase().replace(/(^|\s)\S/g, (head) => head.toUpperCase());

/** none は、None と書くと何も選ばないことに読めるので言い換える。ほかの種類と並ぶので英語のまま出す。 */
export const costTypeName = (v: string) => (v === "none" ? "No cost" : titleCase(v));

/** コストが X のカードに絞るボタンの名前と、絞っている間にコストの範囲の代わりに出す文。No cost と同じく英語のまま出す。 */
export const COST_X_NAME = "X Cost";

export const rarityName = (v: number) => RARITY_NAMES[v] ?? String(v);

/** 範囲の短い文（例: 2〜4）。 */
export function rangeText({ min, max }: Range, t: TFunction): string {
  if (min === null) return t("cardFilter.atMost", { max });
  if (max === null) return t("cardFilter.atLeast", { min });
  return min === max ? String(min) : t("common.range", { from: min, to: max });
}
