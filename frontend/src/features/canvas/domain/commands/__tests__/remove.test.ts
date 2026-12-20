import { describe, expect, test } from "vitest";

import {
  card,
  drawn,
  frame,
  id,
  raw,
  emptyCatalog,
} from "@/features/canvas/domain/__tests__/fixtures";
import { interpretCanvas } from "@/features/canvas/domain/canvas/canvas";
import { remove } from "@/features/canvas/domain/commands/remove";
import { applyChange } from "@/features/canvas/domain/raw/change";

test("カードを消すと、枚数によらずまるごと消える", () => {
  const before = raw(card("a", { count: 3 }), card("b"));

  expect(drawn(before, remove(before, emptyCatalog, [id("a")]))).toEqual(["b"]);
});

/** a・b・c が並んだ枠 f と、枠の外の x。 */
const board = () =>
  raw(
    frame("f"),
    card("a", { z: 1, frame: "f" }),
    card("b", { z: 2, frame: "f" }),
    card("c", { z: 3, frame: "f" }),
    card("x", { x: 2000, z: 4 }),
  );

describe("枠を消す", () => {
  test("中のカードは消さず、描いていた位置のまま枠の外に出す", () => {
    const before = board();
    const positions = new Map(
      interpretCanvas(before, emptyCatalog).cards.map((c) => [c.id, c.position]),
    );

    const after = applyChange(before, remove(before, emptyCatalog, [id("f")]));

    expect(interpretCanvas(after, emptyCatalog).frames).toEqual([]);
    expect(after.objects.map((o) => [o.id, o.position])).toEqual(
      ["a", "b", "c", "x"].map((n) => [n, positions.get(id(n))]),
    );
  });

  test("一緒に選んでいた中のカードは消す", () => {
    const before = board();

    const after = applyChange(before, remove(before, emptyCatalog, [id("f"), id("b")]));

    expect(after.objects.map((o) => o.id)).toEqual(["a", "c", "x"]);
  });
});
