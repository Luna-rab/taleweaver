import { expect, test } from "vitest";

import { CardId } from "@/domain/value-objects/card-id";
import {
  card,
  frame,
  id,
  pile,
  raw,
  emptyCatalog,
} from "@/features/canvas/domain/__tests__/fixtures";
import { addCard, addFrame, paste } from "@/features/canvas/domain/commands/add";
import { CARD_HEIGHT, CARD_WIDTH } from "@/features/canvas/domain/layout";

test("カードを足すと、中心を指定した位置に合わせ、書く直前の値で重なるものがあればずらして、いちばん上に置く", () => {
  // 画面が描いた後に、他人が同じ位置にカードを置いていた
  const before = raw(card("a", { x: 100 - CARD_WIDTH / 2, y: 100 - CARD_HEIGHT / 2, z: 3 }));

  const change = addCard(before, emptyCatalog, CardId("card-new"), { x: 100, y: 100 }, () =>
    id("n"),
  );

  expect(change.add).toEqual([
    {
      id: id("n"),
      kind: "card",
      cardId: CardId("card-new"),
      position: { x: 100 - CARD_WIDTH / 2 + 24, y: 100 - CARD_HEIGHT / 2 + 24 },
      z: 4,
      pile: null,
      frame: null,
    },
  ]);
});

test("at を渡して貼り付けると、全体の左上を at に合わせ、並びと束の関係を保つ", () => {
  const before = raw(card("x", { x: 900 }));

  const change = paste(
    before,
    emptyCatalog,
    [pile("p", { x: 10, y: 20 }), card("a", { x: 10, y: 20, pile: "p" }), card("b", { x: 60 })],
    { x: 300, y: 300 },
  );

  expect(change.add.map((o) => [o.id, o.position])).toEqual([
    // 左端は束、上端は b で決まる
    [id("p"), { x: 300, y: 320 }],
    [id("a"), { x: 300, y: 320 }],
    [id("b"), { x: 350, y: 300 }],
  ]);
});

test("新しい枠は、名前を「フレーム」にして、左上を at に置く", () => {
  expect(addFrame(raw(), emptyCatalog, { x: 10, y: 20 }, () => id("f")).add).toEqual([
    {
      id: id("f"),
      kind: "frame",
      position: { x: 10, y: 20 },
      z: 1,
      name: "フレーム",
      color: "gray",
      columns: 6,
      sort: "custom",
    },
  ]);
});

test("枠とぴったり同じ位置に置くものは、ずらして置く", () => {
  const [placed] = addFrame(raw(frame("g", { x: 10, y: 20 })), emptyCatalog, { x: 10, y: 20 }, () =>
    id("f"),
  ).add;

  expect(placed.position).not.toEqual({ x: 10, y: 20 });
});
