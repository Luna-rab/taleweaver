import { type Brand, createBrand } from "./utils/brand.js";
import { ensure } from "./utils/rule-violation.js";

/**
 * 払う値のあるコストの種類。
 * アリアコストは、チャンピオンの aria カウンターを取り除いて払う（カード Chromatic の文。総合ルールにはまだない）。
 */
export const PAID_COST_TYPES = ["memory", "reserve", "aria"] as const;

export type PaidCostType = (typeof PAID_COST_TYPES)[number];

/**
 * カードのコスト。メモリーコスト・リザーブコスト・アリアコストは別の資源なので、種類を値と一緒に持つ。
 * X コストは数値と混ぜず "X" で表す（取得元は -1 で返すので、並べ替えに -1 が混ざらないようにする）。
 */
export type CardCost = Brand<
  { readonly type: PaidCostType; readonly value: number | "X" } | { readonly type: "none" },
  "CardCost"
>;

export const CardCost = createBrand<CardCost>((v) => {
  if (v.type === "none") return;
  ensure(
    v.value === "X" || (Number.isInteger(v.value) && v.value >= 0),
    `コストが 0 以上の整数でも X でもない: ${String(v.value)}`,
  );
});
