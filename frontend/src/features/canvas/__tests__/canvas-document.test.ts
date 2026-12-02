import { expect, test, vi } from "vitest";
import * as Y from "yjs";

import { CardId } from "@/domain/value-objects/card-id";
import { addObjects, moveObjects, readCanvas } from "@/features/canvas/canvas-document";
import { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { CardObject } from "@/features/canvas/domain/model";

const card = (id: string, x = 0, y = 0): CardObject => ({
  id: CanvasObjectId(id),
  kind: "card",
  cardId: CardId("card-1"),
  position: { x, y },
});

/** 2 つのドキュメントの間で、互いの変更を届け合う。 */
function connected() {
  const mine = new Y.Doc();
  const theirs = new Y.Doc();
  mine.on("update", (update: Uint8Array) => Y.applyUpdate(theirs, update));
  theirs.on("update", (update: Uint8Array) => Y.applyUpdate(mine, update));
  return { mine, theirs };
}

test("足したオブジェクトを読め、動かすと位置だけが変わる", () => {
  const doc = new Y.Doc();

  addObjects(doc, [card("a"), card("b", 10, 0)]);
  moveObjects(doc, [{ id: CanvasObjectId("b"), to: { x: 50, y: 60 } }]);

  expect(readCanvas(doc).objects).toEqual([card("a"), card("b", 50, 60)]);
});

test("まとめて動かした分は、1 つの変更として他人に届く", () => {
  const doc = new Y.Doc();
  addObjects(doc, [card("a"), card("b")]);
  const onUpdate = vi.fn();
  doc.on("update", onUpdate);

  moveObjects(doc, [
    { id: CanvasObjectId("a"), to: { x: 1, y: 2 } },
    { id: CanvasObjectId("b"), to: { x: 3, y: 4 } },
  ]);

  expect(onUpdate).toHaveBeenCalledTimes(1);
  expect(readCanvas(doc).objects).toEqual([card("a", 1, 2), card("b", 3, 4)]);
});

test("形の合わないオブジェクトと、知らない kind のオブジェクトは、ないとみなす", () => {
  const doc = new Y.Doc();
  const objects = doc.getMap("objects");
  objects.set("broken", new Y.Map(Object.entries({ kind: "card", position: { x: "0", y: 0 } })));
  objects.set("future", new Y.Map(Object.entries({ kind: "frame", position: { x: 0, y: 0 } })));
  objects.set("plain", { kind: "card", cardId: "card-1", position: { x: 0, y: 0 } });
  addObjects(doc, [card("a")]);

  expect(readCanvas(doc).objects.map((o) => o.id)).toEqual(["a"]);
});

test("他人が先に消したオブジェクトを動かしても、何も書かない", () => {
  const doc = new Y.Doc();

  moveObjects(doc, [{ id: CanvasObjectId("gone"), to: { x: 1, y: 1 } }]);

  expect(doc.getMap("objects").size).toBe(0);
});

test("書いた変更は他人に届き、同じキャンバスになる", () => {
  const { mine, theirs } = connected();

  addObjects(mine, [card("a")]);
  moveObjects(theirs, [{ id: CanvasObjectId("a"), to: { x: 5, y: 6 } }]);

  expect(readCanvas(mine)).toEqual(readCanvas(theirs));
  expect(readCanvas(mine).objects).toEqual([card("a", 5, 6)]);
});

test("同じオブジェクトの別の欄を同時に変えると、両方が残る", () => {
  const mine = new Y.Doc();
  const theirs = new Y.Doc();
  addObjects(mine, [card("a")]);
  Y.applyUpdate(theirs, Y.encodeStateAsUpdate(mine));

  // 届け合う前に、それぞれが別の欄を書く
  moveObjects(mine, [{ id: CanvasObjectId("a"), to: { x: 5, y: 6 } }]);
  (theirs.getMap("objects").get("a") as Y.Map<unknown>).set("cardId", "card-2");
  Y.applyUpdate(theirs, Y.encodeStateAsUpdate(mine));
  Y.applyUpdate(mine, Y.encodeStateAsUpdate(theirs));

  expect(readCanvas(mine).objects).toEqual([{ ...card("a", 5, 6), cardId: CardId("card-2") }]);
  expect(readCanvas(theirs)).toEqual(readCanvas(mine));
});
