import { expect, test } from "vitest";

import { CardId } from "@/domain/value-objects/card-id";
import { card, id, pile, raw } from "@/features/canvas/domain/__tests__/fixtures";
import { addCard, move, paste } from "@/features/canvas/domain/commands/arrange";
import { CARD_HEIGHT, CARD_WIDTH, PILE_STEP } from "@/features/canvas/domain/layout";
import { applyChange } from "@/features/canvas/domain/raw/change";

test("カードを足すと、中心を指定した位置に合わせ、書く直前の値で重なるものがあればずらして、いちばん上に置く", () => {
  // 画面が描いた後に、他人が同じ位置にカードを置いていた
  const before = raw(card("a", { x: 100 - CARD_WIDTH / 2, y: 100 - CARD_HEIGHT / 2, z: 3 }));

  const change = addCard(before, CardId("card-new"), { x: 100, y: 100 }, () => id("n"));

  expect(change.add).toEqual([
    {
      id: id("n"),
      kind: "card",
      cardId: CardId("card-new"),
      position: { x: 100 - CARD_WIDTH / 2 + 24, y: 100 - CARD_HEIGHT / 2 + 24 },
      z: 4,
      pile: null,
    },
  ]);
});

test("at を渡して貼り付けると、全体の左上を at に合わせ、並びと束の関係を保つ", () => {
  const before = raw(card("x", { x: 900 }));

  const change = paste(
    before,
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

test("束を動かすと、中のカードの position も描いている位置に書き直す", () => {
  const before = raw(pile("p"), card("a", { pile: "p" }), card("b", { z: 1, pile: "p" }));

  const after = applyChange(before, move(before, [{ id: id("p"), to: { x: 100, y: 100 } }]));

  expect(after.objects.map((o) => o.position)).toEqual([
    { x: 100, y: 100 },
    { x: 100, y: 100 },
    { x: 100, y: 100 + PILE_STEP },
  ]);
});
