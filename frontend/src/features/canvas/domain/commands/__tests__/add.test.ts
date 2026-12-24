import { expect, test } from "vitest";

import { CardEditionId } from "@/domain/value-objects/card-edition-id";
import { CardId } from "@/domain/value-objects/card-id";
import { card, frame, id, raw, emptyCatalog } from "@/features/canvas/domain/__tests__/fixtures";
import { addCard, addFrame, paste } from "@/features/canvas/domain/commands/add";
import { CARD_HEIGHT, CARD_WIDTH } from "@/features/canvas/domain/layout";

test("カードを足すと、中心を指定した位置に合わせ、書く直前の値で重なるものがあればずらして、いちばん上に置く", () => {
  // 画面が描いた後に、他人が同じ位置にカードを置いていた
  const before = raw(card("a", { x: 100 - CARD_WIDTH / 2, y: 100 - CARD_HEIGHT / 2, z: 3 }));

  const print = { cardId: CardId("card-new"), editionId: CardEditionId("edition-new") };
  const change = addCard(before, emptyCatalog, print, { x: 100, y: 100 }, () => id("n"));

  expect(change.add).toEqual([
    {
      id: id("n"),
      kind: "card",
      ...print,
      position: { x: 100 - CARD_WIDTH / 2 + 24, y: 100 - CARD_HEIGHT / 2 + 24 },
      z: 4,
      count: 1,
      side: "front",
      frame: null,
    },
  ]);
});

test("at を渡して貼り付けると、全体の左上を at に合わせ、並びを保つ", () => {
  const before = raw(card("x", { x: 900 }));

  const change = paste(before, emptyCatalog, [card("a", { x: 10, y: 20 }), card("b", { x: 60 })], {
    x: 300,
    y: 300,
  });

  expect(change.add.map((o) => [o.id, o.position])).toEqual([
    // 左端は a、上端は b で決まる
    [id("a"), { x: 300, y: 320 }],
    [id("b"), { x: 350, y: 300 }],
  ]);
});

test("新しい枠は、受け取った名前を付けて、左上を at に置く", () => {
  expect(addFrame(raw(), emptyCatalog, { x: 10, y: 20 }, "Frame", () => id("f")).add).toEqual([
    {
      id: id("f"),
      kind: "frame",
      position: { x: 10, y: 20 },
      z: 1,
      name: "Frame",
      color: "gray",
      columns: 6,
      sort: "custom",
    },
  ]);
});

test("枠とぴったり同じ位置に置くものは、ずらして置く", () => {
  const at = { x: 10, y: 20 };
  const [placed] = addFrame(raw(frame("g", at)), emptyCatalog, at, "Frame", () => id("f")).add;

  expect(placed.position).not.toEqual({ x: 10, y: 20 });
});
