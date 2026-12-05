import { expect, test } from "vitest";

import { CardId } from "@/domain/value-objects/card-id";
import { fromClipboardText, toClipboardText } from "@/features/canvas/adapters/clipboard";
import { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { RawCard, RawFrame, RawPile } from "@/features/canvas/domain/raw/raw-canvas";

const card = (id: string, x = 0, y = 0, pile: string | null = null): RawCard => ({
  id: CanvasObjectId(id),
  kind: "card",
  cardId: CardId("card-1"),
  position: { x, y },
  z: 0,
  pile: pile === null ? null : CanvasObjectId(pile),
  frame: null,
});

const frame: RawFrame = {
  id: CanvasObjectId("f"),
  kind: "frame",
  position: { x: 0, y: 0 },
  z: 0,
  name: "メインデッキ",
  color: "sky",
  columns: null,
  sort: "name",
};

const pile: RawPile = {
  id: CanvasObjectId("p"),
  kind: "pile",
  position: { x: 0, y: 0 },
  z: 0,
  frame: frame.id,
};

test("コピーしたオブジェクトを、束や枠との関係ごと読み戻せる", () => {
  const objects = [frame, pile, card("a", 1, 2, "p"), card("b", 3, 4)];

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
      { id: "x", kind: "card", cardId: "card-1", position: { x: "0", y: 0 } },
      { id: "y", kind: "frame", position: { x: 0, y: 0 } },
      { kind: "card", cardId: "card-1", position: { x: 0, y: 0 } },
      { id: "a", kind: "card", cardId: "card-1", position: { x: 5, y: 6 } },
    ],
  });

  expect(fromClipboardText(text)).toEqual([card("a", 5, 6)]);
});
