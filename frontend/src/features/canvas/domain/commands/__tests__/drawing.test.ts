import { expect, test } from "vitest";

import {
  card,
  emptyCatalog,
  frame,
  id,
  newIds,
  raw,
  stroke,
  text,
} from "@/features/canvas/domain/__tests__/fixtures";
import { interpretCanvas } from "@/features/canvas/domain/canvas/canvas";
import { move } from "@/features/canvas/domain/commands/arrange";
import { addStroke, addText, editText } from "@/features/canvas/domain/commands/drawing";
import { drop } from "@/features/canvas/domain/commands/pile";
import { applyChange, noChange } from "@/features/canvas/domain/raw/change";
import { DEFAULT_TEXT_STYLE } from "@/features/canvas/domain/text-settings";

const after = (before: ReturnType<typeof raw>, change: Parameters<typeof applyChange>[1]) =>
  interpretCanvas(applyChange(before, change), emptyCatalog);

test("線とテキストは、カードの重なり順に関わらず、どのカードよりも上に描く", () => {
  const before = raw(stroke("s", { z: 1 }), card("a", { z: 5 }));
  const canvas = interpretCanvas(before, emptyCatalog);

  expect(canvas.items.map((i) => i.id)).toEqual([id("a")]);
  expect(canvas.drawings.map((d) => d.id)).toEqual([id("s")]);
});

test("描いた線は、ほかの線とテキストより上に重ねる", () => {
  const before = raw(stroke("s", { z: 3 }), text("t", { z: 4 }));
  const change = addStroke(
    before,
    [
      { x: 0, y: 0 },
      { x: 10, y: 10 },
    ],
    "red",
    4,
    newIds(),
  );

  expect(after(before, change).drawings.map((d) => d.id)).toEqual([id("s"), id("t"), id("p1")]);
});

test("中身が空白だけのテキストは置かない", () => {
  expect(addText(raw(), id("t"), { x: 0, y: 0 }, { ...DEFAULT_TEXT_STYLE, text: "  " })).toEqual(
    noChange,
  );
});

test("テキストの書き換えは、変わった欄だけを書く", () => {
  const before = raw(text("t"));

  expect(
    editText(before, emptyCatalog, [id("t")], {
      text: "テキスト t",
      fontSize: 40,
      ink: DEFAULT_TEXT_STYLE.ink,
    }),
  ).toEqual({ ...noChange, update: [{ id: id("t"), kind: "text", fontSize: 40 }] });
});

test("複数のテキストの色を 1 回で変える", () => {
  const before = raw(text("t"), text("u"), stroke("s"));

  expect(editText(before, emptyCatalog, [id("t"), id("u"), id("s")], { ink: "red" })).toEqual({
    ...noChange,
    update: [
      { id: id("t"), kind: "text", ink: "red" },
      { id: id("u"), kind: "text", ink: "red" },
    ],
  });
});

test("テキストの中身を空にしたら、テキストを消す", () => {
  const before = raw(text("t"));

  expect(editText(before, emptyCatalog, [id("t")], { text: "" })).toEqual({
    ...noChange,
    remove: [id("t")],
  });
});

test("線を動かすと、位置と重なり順だけが変わる", () => {
  const before = raw(stroke("s"), stroke("u", { z: 1 }));
  const change = move(before, emptyCatalog, [{ id: id("s"), to: { x: 50, y: 60 } }]);

  expect(applyChange(before, change).objects).toEqual([
    { ...stroke("s"), position: { x: 50, y: 60 }, z: 2 },
    stroke("u", { z: 1 }),
  ]);
  expect(after(before, change).drawings.map((d) => d.id)).toEqual([id("u"), id("s")]);
});

test("線をカードと一緒に枠の上で離すと、カードだけが枠に入り、線は離した位置に動く", () => {
  const before = raw(frame("f"), card("a", { x: 1000 }), stroke("s", { x: 1000 }));
  const change = drop(
    before,
    emptyCatalog,
    [
      { id: id("a"), to: { x: 10, y: 40 } },
      { id: id("s"), to: { x: 20, y: 50 } },
    ],
    { x: 20, y: 50 },
    new Set(),
  );
  const canvas = after(before, change);

  expect(canvas.frames[0]?.members).toEqual([id("a")]);
  expect(canvas.drawings[0]?.position).toEqual({ x: 20, y: 50 });
});
