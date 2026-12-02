import { expect, test } from "vitest";

import { CardId } from "@/domain/value-objects/card-id";
import {
  alignTopLeft,
  fromClipboardText,
  shiftObjects,
  toClipboardText,
} from "@/features/canvas/clipboard";
import { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { CardObject } from "@/features/canvas/domain/model";
import type { ObjectFields } from "@/features/canvas/object-fields";

const card = (id: string, x = 0, y = 0): CardObject => ({
  id: CanvasObjectId(id),
  kind: "card",
  cardId: CardId("card-1"),
  position: { x, y },
});

const fields = (x: number, y: number): ObjectFields => ({
  kind: "card",
  cardId: CardId("card-1"),
  position: { x, y },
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

test("右と下に同じだけずらす", () => {
  expect(shiftObjects([fields(1, 2), fields(3, 4)], 24)).toEqual([fields(25, 26), fields(27, 28)]);
});

test("並びを保ったまま、全体の左上を指定した位置に合わせる", () => {
  // 左端は 1 枚目、上端は 2 枚目で決まる
  expect(alignTopLeft([fields(10, 50), fields(30, 20)], { x: 100, y: 200 })).toEqual([
    fields(100, 230),
    fields(120, 200),
  ]);
});
