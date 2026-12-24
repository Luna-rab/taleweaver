import { expect, test } from "vitest";

import { countFilters, toFilterQuery } from "@/infrastructure/http/card-filter";

test.each([
  ["条件がない", {}, {}],
  [
    "どれかか、すべてかを選べる値は、どれかならカンマで区切り、すべてならキーを繰り返す",
    {
      element: { values: ["FIRE", "WATER"], all: false },
      type: { values: ["ALLY", "GREATER BOON"], all: true },
    },
    { element: "FIRE,WATER", type: ["ALLY", "GREATER BOON"] },
  ],
  [
    "どれかに当たればよい値は、カンマで区切る",
    { set: ["DOA 1st", "CBL"], rarity: [1, 9] },
    { set: "DOA 1st,CBL", rarity: "1,9" },
  ],
  [
    "1 つだけ選ぶ値は、そのまま載せる",
    { costType: "none", speed: "fast" },
    { costType: "none", speed: "fast" },
  ],
  [
    "範囲は、両端が同じならその数、片側だけなら以上か以下にする",
    {
      cost: { min: "2", max: "4" },
      level: { min: "3", max: "3" },
      life: { min: "5", max: "" },
      power: { min: "", max: "2" },
    },
    { cost: "2..4", level: "3", life: "5..", power: "..2" },
  ],
  [
    "コストを X に絞ると、範囲より優先する",
    { cost: { min: "1", max: "3" }, costX: true },
    { cost: "X" },
  ],
  [
    "文字列は前後の空白を除く",
    { text: "  can't attack ", illustrator: " Hanh " },
    { text: "can't attack", illustrator: "Hanh" },
  ],
  [
    "空の値は載せない",
    {
      text: " ",
      element: { values: [], all: true },
      set: [],
      costType: undefined,
      cost: { min: " ", max: "" },
      costX: false,
      illustrator: "",
    },
    {},
  ],
] as const)("%s", (_, filter, query) => {
  expect(toFilterQuery(filter)).toEqual(query);
});

test("付けている条件の数は、コストの範囲と X を 1 つと数える", () => {
  expect(
    countFilters({
      element: { values: ["FIRE", "WATER"], all: false },
      cost: { min: "1", max: "" },
      costX: true,
      text: " ",
    }),
  ).toBe(2);
});
