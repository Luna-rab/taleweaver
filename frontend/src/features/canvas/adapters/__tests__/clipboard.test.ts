import { expect, test } from "vitest";

import { CardId } from "@/domain/value-objects/card-id";
import { fromClipboardText, toClipboardText } from "@/features/canvas/adapters/clipboard";
import { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { CardObject, ObjectFields } from "@/features/canvas/domain/model";

const card = (id: string, x = 0, y = 0): CardObject => ({
  id: CanvasObjectId(id),
  kind: "card",
  cardId: CardId("card-1"),
  position: { x, y },
  z: 0,
});

const fields = (x: number, y: number): ObjectFields => ({
  kind: "card",
  cardId: CardId("card-1"),
  position: { x, y },
  z: 0,
});

test("コピーしたオブジェクトを、id を除いて読み戻せる", () => {
  const text = toClipboardText([card("a", 1, 2), card("b", 3, 4)]);

  expect(fromClipboardText(text)).toEqual([fields(1, 2), fields(3, 4)]);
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
      { kind: "card", cardId: "card-1", position: { x: "0", y: 0 } },
      { kind: "frame", position: { x: 0, y: 0 } },
      { kind: "card", cardId: "card-1", position: { x: 5, y: 6 } },
    ],
  });

  expect(fromClipboardText(text)).toEqual([fields(5, 6)]);
});
