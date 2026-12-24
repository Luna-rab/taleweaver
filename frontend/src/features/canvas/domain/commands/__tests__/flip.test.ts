import { expect, test } from "vitest";

import { card, frame, id, raw } from "@/features/canvas/domain/__tests__/fixtures";
import { flipCard } from "@/features/canvas/domain/commands/flip";
import { noChange } from "@/features/canvas/domain/raw/change";

test("裏返すと、そのカードの面だけを反対にして書く", () => {
  const before = raw(card("a"), card("b", { side: "back" }));

  expect(flipCard(before, id("a"))).toEqual({
    ...noChange,
    update: [{ id: id("a"), kind: "card", side: "back" }],
  });
  expect(flipCard(before, id("b"))).toEqual({
    ...noChange,
    update: [{ id: id("b"), kind: "card", side: "front" }],
  });
});

test("カードでないものと、ほかの人が消したカードには何も書かない", () => {
  const before = raw(frame("f"));

  expect(flipCard(before, id("f"))).toEqual(noChange);
  expect(flipCard(before, id("gone"))).toEqual(noChange);
});
