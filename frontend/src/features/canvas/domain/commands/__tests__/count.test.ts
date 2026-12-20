import { expect, test } from "vitest";

import { card, frame, id, raw } from "@/features/canvas/domain/__tests__/fixtures";
import { changeCount } from "@/features/canvas/domain/commands/count";
import { noChange } from "@/features/canvas/domain/raw/change";

test("枚数を増やす・減らすと、そのカードの枚数だけを書く", () => {
  const before = raw(card("a", { count: 2 }), card("b"));

  expect(changeCount(before, id("a"), 1)).toEqual({
    ...noChange,
    update: [{ id: id("a"), kind: "card", count: 3 }],
  });
  expect(changeCount(before, id("a"), -1)).toEqual({
    ...noChange,
    update: [{ id: id("a"), kind: "card", count: 1 }],
  });
});

test("1 枚のカードは減らさない", () => {
  expect(changeCount(raw(card("a")), id("a"), -1)).toEqual(noChange);
});

test("カードでないものと、ほかの人が消したカードには何も書かない", () => {
  const before = raw(frame("f"));

  expect(changeCount(before, id("f"), 1)).toEqual(noChange);
  expect(changeCount(before, id("gone"), 1)).toEqual(noChange);
});
