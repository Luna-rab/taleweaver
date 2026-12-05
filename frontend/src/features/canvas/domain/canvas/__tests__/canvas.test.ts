import { expect, test } from "vitest";

import { card, pile, emptyCatalog } from "@/features/canvas/domain/__tests__/fixtures";
import { interpretCanvas } from "@/features/canvas/domain/canvas/canvas";
import { PILE_STEP } from "@/features/canvas/domain/layout";

test("z の小さいものから描く。同じ z なら id の順にする", () => {
  const canvas = interpretCanvas(
    {
      objects: [card("b", { z: 1 }), card("c"), card("a", { z: 1 })],
    },
    emptyCatalog,
  );

  expect(canvas.items.map((i) => i.id)).toEqual(["c", "a", "b"]);
});

test("束は中のカードを、束の中の z の順に持ち、束の位置からずらして描く", () => {
  const canvas = interpretCanvas(
    {
      objects: [
        pile("p", { x: 10, y: 20, z: 1 }),
        card("a", { x: 999, z: 2, pile: "p" }),
        card("b", { z: 1, pile: "p" }),
      ],
    },
    emptyCatalog,
  );

  expect(canvas.items).toEqual([
    {
      kind: "pile",
      id: "p",
      position: { x: 10, y: 20 },
      cards: [
        { kind: "card", id: "b", cardId: "card-b", position: { x: 10, y: 20 } },
        { kind: "card", id: "a", cardId: "card-a", position: { x: 10, y: 20 + PILE_STEP } },
      ],
    },
  ]);
});

test("消えた束を指すカードは、束に入っていないカードとして、自分の位置に描く", () => {
  const canvas = interpretCanvas(
    { objects: [card("a", { x: 5, y: 6, pile: "gone" })] },
    emptyCatalog,
  );

  expect(canvas.items).toEqual([
    { kind: "card", id: "a", cardId: "card-a", position: { x: 5, y: 6 } },
  ]);
});

test("中のカードがない束は描かない", () => {
  expect(
    interpretCanvas({ objects: [pile("p"), card("a", { z: 1 })] }, emptyCatalog).items.map(
      (i) => i.id,
    ),
  ).toEqual(["a"]);
});
