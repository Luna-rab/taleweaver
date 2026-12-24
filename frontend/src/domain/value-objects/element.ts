import type { CardCharacteristics } from "@taleweaver/backend/api";

import type { Unbranded } from "@/lib/brand";

/** カードの属性。 */
export type Element = Unbranded<CardCharacteristics["elements"][number]>;

// backend は値の一覧を公開しないので、ここに持つ。Record にするのは、backend が値を足したときに型検査で気づくため
const ELEMENT_SET = {
  NORM: true,
  FIRE: true,
  WATER: true,
  WIND: true,
  ARCANE: true,
  ASTRA: true,
  CRUX: true,
  EXIA: true,
  LUXEM: true,
  NEOS: true,
  TERA: true,
  UMBRA: true,
  EXALTED: true,
} satisfies Record<Element, true>;

/**
 * すべての属性。NORM・基本の属性・上級の属性の順で、それぞれの中は総合ルールの一覧（type-list#Elements）と同じ。
 * EXALTED だけは、ほかの属性と組で付く特別な上級の属性なので、最後に置く。
 * 検索の条件の選択肢と、枠の中のカードを並べる順に使う。
 */
export const ELEMENTS = Object.keys(ELEMENT_SET) as readonly Element[];
