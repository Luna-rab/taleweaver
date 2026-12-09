import { expect, test } from "vitest";

import {
  card,
  frame,
  id,
  pile,
  raw,
  emptyCatalog,
  text,
} from "@/features/canvas/domain/__tests__/fixtures";
import { interpretCanvas } from "@/features/canvas/domain/canvas/canvas";
import { draggedBy, lockedBy, type Presence } from "@/features/canvas/domain/presence";

const dragging = (...moves: [string, number][]): Presence => ({
  guest: { name: "ゲスト 1234", color: "sky" },
  cursor: null,
  selection: [],
  dragging: moves.map(([n, x]) => ({ id: id(n), to: { x, y: 0 } })),
  editing: null,
});

test("ほかの人が編集しているテキストをロックする", () => {
  const canvas = interpretCanvas(raw(text("t"), text("u")), emptyCatalog);

  expect(lockedBy(new Map(), canvas, [id("t"), null])).toEqual(new Set([id("t")]));
});

test("2 人が同じものをドラッグしていたら、後に並ぶ人の位置にする", () => {
  expect(draggedBy([dragging(["a", 10]), dragging(["a", 20], ["b", 30])])).toEqual(
    new Map([
      [id("a"), { x: 20, y: 0 }],
      [id("b"), { x: 30, y: 0 }],
    ]),
  );
});

test("ほかの人がドラッグしているものと、ドラッグしている束の中のカードをロックする", () => {
  const canvas = interpretCanvas(
    raw(card("a"), card("b"), pile("p"), card("c", { pile: "p" }), card("d", { z: 1, pile: "p" })),
    emptyCatalog,
  );

  expect(lockedBy(draggedBy([dragging(["a", 0]), dragging(["p", 0])]), canvas, [])).toEqual(
    new Set([id("a"), id("p"), id("c"), id("d")]),
  );
});

test("ほかの人がドラッグしている枠の中のものと、その中の束のカードをロックする", () => {
  const canvas = interpretCanvas(
    raw(
      frame("f"),
      card("a", { frame: "f" }),
      pile("p", { frame: "f" }),
      card("c", { pile: "p" }),
      card("d", { z: 1, pile: "p" }),
      card("outside"),
    ),
    emptyCatalog,
  );

  expect(lockedBy(draggedBy([dragging(["f", 0])]), canvas, [])).toEqual(
    new Set([id("f"), id("a"), id("p"), id("c"), id("d")]),
  );
});
