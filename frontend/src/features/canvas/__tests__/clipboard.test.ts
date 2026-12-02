import { expect, test } from "vitest";

import { CardId } from "@/domain/value-objects/card-id";
import { fromClipboardText, toClipboardText } from "@/features/canvas/clipboard";
import { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { CardObject } from "@/features/canvas/domain/model";

const card = (id: string, x = 0, y = 0): CardObject => ({
  id: CanvasObjectId(id),
  kind: "card",
  cardId: CardId("card-1"),
  position: { x, y },
});

test("コピーしたオブジェクトを、id を除いて読み戻せる", () => {
  const text = toClipboardText([card("a", 1, 2), card("b", 3, 4)]);

  expect(fromClipboardText(text)).toEqual([
    { kind: "card", cardId: CardId("card-1"), position: { x: 1, y: 2 } },
    { kind: "card", cardId: CardId("card-1"), position: { x: 3, y: 4 } },
  ]);
});

test("このアプリがコピーした文字列でなければ null を返す", () => {
  expect(fromClipboardText("Acerbica")).toBeNull();
  expect(fromClipboardText("")).toBeNull();
  expect(fromClipboardText(JSON.stringify({ objects: [] }))).toBeNull();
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

  expect(fromClipboardText(text)).toEqual([
    { kind: "card", cardId: CardId("card-1"), position: { x: 5, y: 6 } },
  ]);
});
