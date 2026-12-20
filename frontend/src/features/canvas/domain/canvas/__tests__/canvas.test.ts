import { expect, test } from "vitest";

import { card, emptyCatalog, raw } from "@/features/canvas/domain/__tests__/fixtures";
import { interpretCanvas } from "@/features/canvas/domain/canvas/canvas";

test("z の小さいものから描く。同じ z なら id の順にする", () => {
  const canvas = interpretCanvas(
    raw(card("b", { z: 1 }), card("c"), card("a", { z: 1 })),
    emptyCatalog,
  );

  expect(canvas.cards.map((c) => c.id)).toEqual(["c", "a", "b"]);
});
