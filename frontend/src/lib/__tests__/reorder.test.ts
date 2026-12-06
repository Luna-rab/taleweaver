import { expect, test } from "vitest";

import { reorderIndex } from "@/lib/reorder";

test.each([
  // [a, b, c] の c（2）を a の前（0）へ → [c, a, b] で 0
  { from: 2, slot: 0, index: 0 },
  // a（0）を末尾（3）へ → [b, c, a] で 2
  { from: 0, slot: 3, index: 2 },
  // a（0）を c の前（2）へ → [b, a, c] で 1
  { from: 0, slot: 2, index: 1 },
  // 自分の前と自分の後ろは、動かさない
  { from: 1, slot: 1, index: 1 },
  { from: 1, slot: 2, index: 1 },
])("$from 番目を $slot 番目の前へ動かすと、$index 番目になる", ({ from, slot, index }) => {
  expect(reorderIndex(from, slot)).toBe(index);
});
