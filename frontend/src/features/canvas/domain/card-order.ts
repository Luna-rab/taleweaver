import { ELEMENTS } from "@/domain/value-objects/element";
import type { CatalogCard } from "@/features/canvas/domain/catalog-card";

/**
 * コストの種類の並ぶ順。コストのないカード（MASTERY など）は、どのコストの仲間でもないので後ろに置く。
 * Record にするのは、backend が種類を足したときに型検査で気づくため。
 * カードの検索のコストの順（backend の infrastructure/db/queries/catalog-queries.ts）と同じ順。変えるときは両方を変える。
 */
const COST_TYPE_ORDER = {
  memory: 0,
  aria: 1,
  reserve: 2,
  none: 3,
} satisfies Record<CatalogCard["cost"]["type"], number>;

/**
 * 枠の中で自動で並べる順に、カードを比べる。sortKeys を前から見て最初に違ったもので決め、すべて同じなら名前で決める。
 */
export function compareCards(a: CatalogCard, b: CatalogCard): number {
  const [x, y] = [sortKeys(a), sortKeys(b)];
  const at = x.findIndex((key, index) => key !== y[index]);
  if (at === -1) return byName.compare(a.name, b.name);
  return x[at] < y[at] ? -1 : 1;
}

const sortKeys = ({ types, cost, level, elements }: CatalogCard): readonly number[] => [
  // トークンはデッキに入らない（game-mechanics-tokens#General Rules:3）。取得元ではコストの種類が reserve なので、
  // 先に分けないとデッキのカードに混ざる
  Number(types.includes("TOKEN")),
  COST_TYPE_ORDER[cost.type],
  level ?? Infinity,
  ELEMENTS.indexOf(mainElement(elements)),
  // EXALTED の付いたカードは、組になった属性のカードの後ろに続ける（NORM・NORM と EXALTED・FIRE・FIRE と EXALTED…）
  Number(elements.includes("EXALTED")),
  // X は払う値が決まっていないので、数の後ろに置く
  cost.type === "none" || cost.value === "X" ? Infinity : cost.value,
];

/**
 * 並べるのに使う属性。EXALTED はほかの属性と組で付くので、組になった方を使う。
 * 属性のないカードは Norm とみなす（parts-of-a-card-element#Element:1.a）。
 */
const mainElement = (elements: CatalogCard["elements"]) =>
  elements.find((e) => e !== "EXALTED") ?? elements.at(0) ?? "NORM";

// 比べるたびに作らないよう、1 つを使い回す
const byName = new Intl.Collator();
