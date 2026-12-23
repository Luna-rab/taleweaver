import { expect, test } from "vitest";

import { fromClipboardText, toClipboardText } from "@/features/canvas/adapters/clipboard";
import { card, id } from "@/features/canvas/domain/__tests__/fixtures";
import type { RawFrame } from "@/features/canvas/domain/raw/raw-canvas";

const frame: RawFrame = {
  id: id("f"),
  kind: "frame",
  position: { x: 0, y: 0 },
  z: 0,
  name: "メインデッキ",
  color: "sky",
  columns: null,
  sort: "auto",
};

test("コピーしたオブジェクトを、枚数と枠との関係ごと読み戻せる", () => {
  const objects = [
    frame,
    card("a", { x: 1, y: 2, count: 3, frame: "f" }),
    card("b", { x: 3, y: 4 }),
  ];

  expect(fromClipboardText(toClipboardText(objects))).toEqual(objects);
});

test("このアプリがコピーした文字列でなければ空の配列を返す", () => {
  expect(fromClipboardText("Acerbica")).toEqual([]);
  expect(fromClipboardText("")).toEqual([]);
  expect(fromClipboardText(JSON.stringify({ objects: [] }))).toEqual([]);
});

test("形の合わないオブジェクトと知らない kind のオブジェクトは読み飛ばす", () => {
  const text = JSON.stringify({
    format: "taleweaver/canvas-objects",
    objects: [
      { ...card("x"), position: { x: "0", y: 0 } },
      card("zero", { count: 0 }),
      { id: "y", kind: "unknown", position: { x: 0, y: 0 } },
      { ...card("no-id"), id: undefined },
      card("a", { x: 5, y: 6 }),
    ],
  });

  expect(fromClipboardText(text)).toEqual([card("a", { x: 5, y: 6 })]);
});
