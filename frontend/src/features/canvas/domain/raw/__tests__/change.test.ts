import { expect, test } from "vitest";

import { card, frame, id, raw, stroke } from "@/features/canvas/domain/__tests__/fixtures";
import { applyChange, noChange } from "@/features/canvas/domain/raw/change";

test("枠の設定は渡した欄だけを書き、undefined の欄は書かない", () => {
  const before = raw(frame("f"));

  const after = applyChange(before, {
    ...noChange,
    update: [{ id: id("f"), kind: "frame", columns: null, sort: "name", color: undefined }],
  });

  expect(after.objects).toEqual([{ ...frame("f"), columns: null, sort: "name" }]);
});

test("種類の違うオブジェクトには書かない", () => {
  const before = raw(card("a"), stroke("s"));

  const after = applyChange(before, {
    ...noChange,
    update: [
      { id: id("a"), kind: "frame", name: "カードに名前はない" },
      { id: id("s"), kind: "card", pile: id("a") },
    ],
  });

  expect(after.objects).toEqual(before.objects);
});
