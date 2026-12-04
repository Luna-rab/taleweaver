import { expect, test } from "vitest";

import { card, frame, id, raw } from "@/features/canvas/domain/__tests__/fixtures";
import { applyChange, noChange } from "@/features/canvas/domain/raw/change";

test("枠の設定は渡した欄だけを書き、undefined の欄と種類の持たない欄は書かない", () => {
  const before = raw(frame("f"), card("a"));

  const after = applyChange(before, {
    ...noChange,
    update: [
      { id: id("f"), columns: null, sort: "name", color: undefined },
      { id: id("a"), name: "カードに名前はない" },
    ],
  });

  expect(after.objects).toEqual([{ ...frame("f"), columns: null, sort: "name" }, card("a")]);
});
