import { expect, test } from "vitest";

import { tileColumns } from "@/features/canvas/appearance/card-tile";

test("パネルの最小の幅に、大は 1 列、中は 2 列、小は 3 列並ぶ", () => {
  expect(tileColumns(318, "large")).toBe(1);
  expect(tileColumns(318, "medium")).toBe(2);
  expect(tileColumns(318, "small")).toBe(3);
});

test("次のタイルが間も含めて収まる幅になったら、列を増やす", () => {
  expect(tileColumns(475, "medium")).toBe(2);
  expect(tileColumns(476, "medium")).toBe(3);
});

test("タイルより狭くても 1 列は並べる", () => {
  expect(tileColumns(262, "large")).toBe(1);
});
