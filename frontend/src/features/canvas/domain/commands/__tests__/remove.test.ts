import { expect, test } from "vitest";

import {
  card,
  drawn,
  id,
  pile,
  raw,
  emptyCatalog,
} from "@/features/canvas/domain/__tests__/fixtures";
import { remove } from "@/features/canvas/domain/commands/remove";

test("束を消すと、中のカードも消える", () => {
  const before = raw(pile("p"), card("a", { pile: "p" }), card("b", { pile: "p" }), card("c"));

  expect(drawn(before, remove(before, emptyCatalog, [id("p")]))).toEqual(["c"]);
});

test("束の中のカードを消して 1 枚になったら、束は解ける", () => {
  const before = raw(pile("p"), card("a", { pile: "p" }), card("b", { z: 1, pile: "p" }));

  expect(drawn(before, remove(before, emptyCatalog, [id("b")]))).toEqual(["a"]);
});
