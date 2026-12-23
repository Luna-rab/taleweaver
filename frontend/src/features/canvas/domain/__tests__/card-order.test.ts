import { expect, test } from "vitest";

import { catalogCard } from "@/features/canvas/domain/__tests__/fixtures";
import { compareCards } from "@/features/canvas/domain/card-order";
import type { CatalogCard } from "@/features/canvas/domain/catalog-card";

const reserve = (value: number | "X") => ({ type: "reserve", value }) as const;
const memory = (value: number | "X") => ({ type: "memory", value }) as const;

/** 並ぶはずの順に渡す。前の条件が後の条件より先に効くよう、前のカードほど後の条件では後ろになる値にする。 */
const cases: [string, Partial<CatalogCard>[]][] = [
  [
    "トークンは、コストの種類によらず後ろにまとめる",
    [
      { cost: { type: "none" }, elements: ["UMBRA"], name: "Z" },
      { cost: memory(0), types: ["TOKEN", "ALLY"], name: "A" },
    ],
  ],
  [
    "コストの種類は memory・aria・reserve・なしの順",
    [
      { cost: memory(3), elements: ["WIND"], name: "D" },
      { cost: { type: "aria", value: 2 }, elements: ["WATER"], name: "C" },
      { cost: reserve(1), elements: ["FIRE"], name: "B" },
      { cost: { type: "none" }, elements: ["NORM"], name: "A" },
    ],
  ],
  [
    "レベルの小さい順に並べ、レベルのないカードはその後ろに置く",
    [
      { cost: memory(3), level: 0, elements: ["WIND"] },
      { cost: memory(2), level: 1, elements: ["WATER"] },
      { cost: memory(1), level: 10, elements: ["FIRE"] },
      { cost: memory(0), level: null, elements: ["NORM"] },
    ],
  ],
  [
    "属性の順に並べ、EXALTED の付いたカードは組になった属性の後ろに続ける",
    [
      { elements: ["NORM"], cost: reserve(9) },
      { elements: ["EXALTED", "NORM"], cost: reserve(8) },
      { elements: ["FIRE"], cost: reserve(7) },
      { elements: ["WATER"], cost: reserve(6) },
      { elements: ["WIND"], cost: reserve(5) },
      { elements: ["EXALTED", "WIND"], cost: reserve(4) },
      { elements: ["ARCANE"], cost: reserve(3) },
      { elements: ["UMBRA"], cost: reserve(2) },
    ],
  ],
  [
    "属性のないカードは NORM とみなす",
    [
      { elements: ["NORM"], cost: reserve(1) },
      { elements: [], cost: reserve(2) },
      { elements: ["NORM"], cost: reserve(3) },
    ],
  ],
  [
    "コストの小さい順に並べ、X は後ろに置く",
    [
      { cost: reserve(2), name: "C" },
      { cost: reserve(10), name: "B" },
      { cost: reserve("X"), name: "A" },
    ],
  ],
  ["ほかが同じなら名前の順に並べる", [{ name: "Apple" }, { name: "banana" }, { name: "Cherry" }]],
];

test.each(cases)("%s", (_, values) => {
  const expected = values.map(catalogCard);

  expect(expected.toReversed().toSorted(compareCards)).toEqual(expected);
});
