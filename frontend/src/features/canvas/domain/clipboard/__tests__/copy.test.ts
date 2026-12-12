import { expect, test } from "vitest";

import {
  card,
  frame,
  id,
  newIds,
  pile,
  raw,
  emptyCatalog,
  stroke,
  text,
} from "@/features/canvas/domain/__tests__/fixtures";
import { interpretCanvas, type Pile } from "@/features/canvas/domain/canvas/canvas";
import { copyOf, withNewIds } from "@/features/canvas/domain/clipboard/copy";
import { PILE_STEP } from "@/features/canvas/domain/layout";

test("線とテキストをコピーすると、上下の順を保ち、点と中身もそのまま写す", () => {
  const before = raw(text("t", { z: 5 }), stroke("s", { z: 2 }), card("a", { z: 9 }));
  const canvas = interpretCanvas(before, emptyCatalog);

  const pasted = interpretCanvas(
    { objects: withNewIds(copyOf(canvas, canvas.drawings), newIds()) },
    emptyCatalog,
  );

  expect(pasted.drawings).toEqual(
    canvas.drawings.map((d, i) => ({ ...d, id: id(["p1", "p2"][i]!) })),
  );
});

test("束をコピーして貼り付けると、中のカードも新しい束に入る", () => {
  const canvas = interpretCanvas(
    raw(pile("p", { x: 10 }), card("a", { pile: "p" }), card("b", { z: 1, pile: "p" })),
    emptyCatalog,
  );

  const pasted = withNewIds(copyOf(canvas, canvas.items), newIds());

  expect(pasted.map((o) => [o.id, o.kind === "card" ? o.pile : null])).toEqual([
    [id("p1"), null],
    [id("p2"), id("p1")],
    [id("p3"), id("p1")],
  ]);
});

test("枠をコピーして貼り付けると、中のものも新しい枠に、同じ並びで入る。一緒に選んだ中のものを二重に写さない", () => {
  const before = raw(frame("f"), card("a", { z: 2, frame: "f" }), card("b", { z: 1, frame: "f" }));
  const canvas = interpretCanvas(before, emptyCatalog);
  const [f] = canvas.frames;

  const pasted = withNewIds(copyOf(canvas, [f, ...canvas.items]), newIds());

  // 枠が p1、並ぶ順に b が p2、a が p3 になる
  expect(interpretCanvas({ objects: pasted }, emptyCatalog).frames.map((p) => p.members)).toEqual([
    [id("p2"), id("p3")],
  ]);
  expect(pasted).toHaveLength(3);
});

test("枠の中から 1 つだけコピーすると、枠に入らないものとして描いていた位置に写す", () => {
  const canvas = interpretCanvas(
    raw(frame("f", { x: 100 }), card("a", { frame: "f" })),
    emptyCatalog,
  );
  const [a] = canvas.items;

  expect(copyOf(canvas, [a])).toEqual([
    expect.objectContaining({ id: id("a"), position: a.position, frame: null }),
  ]);
});

test("束の中から 1 枚だけコピーすると、束に入らないカードとして描いていた位置に写す", () => {
  const before = raw(
    pile("p", { x: 10 }),
    card("a", { pile: "p" }),
    card("b", { z: 1, pile: "p" }),
  );
  const canvas = interpretCanvas(before, emptyCatalog);
  const [p] = canvas.items as [Pile];

  // z は描く順の番号（束・a・b の順で 2）
  expect(copyOf(canvas, [p.cards[1]])).toEqual([
    { ...before.objects[2], z: 2, pile: null, position: { x: 10, y: PILE_STEP } },
  ]);
});
