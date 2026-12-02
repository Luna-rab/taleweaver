import { expect, test } from "vitest";

import { card, id, newIds, pile, raw } from "@/features/canvas/domain/__tests__/fixtures";
import { interpretCanvas, type Pile } from "@/features/canvas/domain/canvas/canvas";
import { copyOf, withNewIds } from "@/features/canvas/domain/clipboard/copy";
import { PILE_STEP } from "@/features/canvas/domain/layout";

test("束をコピーして貼り付けると、中のカードも新しい束に入る", () => {
  const canvas = interpretCanvas(
    raw(pile("p", { x: 10 }), card("a", { pile: "p" }), card("b", { z: 1, pile: "p" })),
  );

  const pasted = withNewIds(copyOf(canvas, canvas.items), newIds());

  expect(pasted.map((o) => [o.id, o.kind === "card" ? o.pile : null])).toEqual([
    [id("p1"), null],
    [id("p2"), id("p1")],
    [id("p3"), id("p1")],
  ]);
});

test("束の中から 1 枚だけコピーすると、束に入らないカードとして描いていた位置に写す", () => {
  const before = raw(
    pile("p", { x: 10 }),
    card("a", { pile: "p" }),
    card("b", { z: 1, pile: "p" }),
  );
  const canvas = interpretCanvas(before);
  const [p] = canvas.items as [Pile];

  // z は描く順の番号（束・a・b の順で 2）
  expect(copyOf(canvas, [p.cards[1]])).toEqual([
    { ...before.objects[2], z: 2, pile: null, position: { x: 10, y: PILE_STEP } },
  ]);
});
