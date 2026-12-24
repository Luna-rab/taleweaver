import { expect, test } from "vitest";

import {
  card,
  frame,
  id,
  newIds,
  raw,
  emptyCatalog,
  stroke,
  text,
} from "@/features/canvas/domain/__tests__/fixtures";
import { interpretCanvas } from "@/features/canvas/domain/canvas/canvas";
import { copyOf, withNewIds } from "@/features/canvas/domain/clipboard/copy";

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

test("カードをコピーして貼り付けると、枚数と面もそのまま写す", () => {
  const before = raw(card("a", { x: 10, count: 3, side: "back" }));
  const canvas = interpretCanvas(before, emptyCatalog);

  expect(withNewIds(copyOf(canvas, canvas.cards), newIds())).toEqual([
    { ...before.objects[0], id: id("p1") },
  ]);
});

test("枠をコピーして貼り付けると、中のカードも新しい枠に、同じ並びで入る。一緒に選んだ中のカードを二重に写さない", () => {
  const before = raw(frame("f"), card("a", { z: 2, frame: "f" }), card("b", { z: 1, frame: "f" }));
  const canvas = interpretCanvas(before, emptyCatalog);
  const [f] = canvas.frames;

  const pasted = withNewIds(copyOf(canvas, [f, ...canvas.cards]), newIds());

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
  const [a] = canvas.cards;

  expect(copyOf(canvas, [a])).toEqual([
    expect.objectContaining({ id: id("a"), position: a.position, frame: null }),
  ]);
});
