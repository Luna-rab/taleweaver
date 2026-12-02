import { describe, expect, test, vi } from "vitest";
import * as Y from "yjs";

import { CardId } from "@/domain/value-objects/card-id";
import {
  addObjects,
  createHistory,
  type Move,
  moveObjects,
  readCanvas,
  removeObjects,
} from "@/features/canvas/adapters/canvas-document";
import { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { CardObject } from "@/features/canvas/domain/model";

const card = (id: string, x = 0, y = 0, z = 0): CardObject => ({
  id: CanvasObjectId(id),
  kind: "card",
  cardId: CardId("card-1"),
  position: { x, y },
  z,
});

const move = (id: string, x: number, y: number, z = 0): Move => ({
  id: CanvasObjectId(id),
  to: { x, y },
  z,
});

/** 2 つのドキュメントの間で、互いの変更を届け合う。 */
function connected() {
  const mine = new Y.Doc();
  const theirs = new Y.Doc();
  mine.on("update", (update: Uint8Array) => Y.applyUpdate(theirs, update));
  theirs.on("update", (update: Uint8Array) => Y.applyUpdate(mine, update));
  return { mine, theirs };
}

test("足したオブジェクトを読め、動かすと位置と重なり順だけが変わる", () => {
  const doc = new Y.Doc();

  addObjects(doc, [card("a"), card("b", 10, 0)]);
  moveObjects(doc, [move("b", 50, 60, 3)]);

  expect(readCanvas(doc).objects).toEqual([card("a"), card("b", 50, 60, 3)]);
});

test("まとめて動かした分は、1 つの変更として他人に届く", () => {
  const doc = new Y.Doc();
  addObjects(doc, [card("a"), card("b")]);
  const onUpdate = vi.fn();
  doc.on("update", onUpdate);

  moveObjects(doc, [move("a", 1, 2), move("b", 3, 4)]);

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

test("重なり順を持つ前に書いたオブジェクトは、いちばん下にあるとみなす", () => {
  const doc = new Y.Doc();
  doc
    .getMap("objects")
    .set(
      "old",
      new Y.Map(Object.entries({ kind: "card", cardId: "card-1", position: { x: 0, y: 0 } })),
    );

  expect(readCanvas(doc).objects).toEqual([card("old")]);
});

test("他人が先に消したオブジェクトを動かしても、何も書かない", () => {
  const doc = new Y.Doc();

  moveObjects(doc, [move("gone", 1, 1)]);

  expect(doc.getMap("objects").size).toBe(0);
});

test("書いた変更は他人に届き、同じキャンバスになる", () => {
  const { mine, theirs } = connected();

  addObjects(mine, [card("a")]);
  moveObjects(theirs, [move("a", 5, 6)]);

  expect(readCanvas(mine)).toEqual(readCanvas(theirs));
  expect(readCanvas(mine).objects).toEqual([card("a", 5, 6)]);
});

test("同じオブジェクトの別の欄を同時に変えると、両方が残る", () => {
  const mine = new Y.Doc();
  const theirs = new Y.Doc();
  addObjects(mine, [card("a")]);
  Y.applyUpdate(theirs, Y.encodeStateAsUpdate(mine));

  // 届け合う前に、それぞれが別の欄を書く
  moveObjects(mine, [move("a", 5, 6)]);
  (theirs.getMap("objects").get("a") as Y.Map<unknown>).set("cardId", "card-2");
  Y.applyUpdate(theirs, Y.encodeStateAsUpdate(mine));
  Y.applyUpdate(mine, Y.encodeStateAsUpdate(theirs));

  expect(readCanvas(mine).objects).toEqual([{ ...card("a", 5, 6), cardId: CardId("card-2") }]);
  expect(readCanvas(theirs)).toEqual(readCanvas(mine));
});

test("消したオブジェクトはなくなり、残りはそのまま", () => {
  const doc = new Y.Doc();
  addObjects(doc, [card("a"), card("b"), card("c")]);

  removeObjects(doc, [CanvasObjectId("a"), CanvasObjectId("c")]);

  expect(readCanvas(doc).objects).toEqual([card("b")]);
});

test("他人が先に消したオブジェクトを消しても、何も起きない", () => {
  const { mine, theirs } = connected();
  addObjects(mine, [card("a")]);

  removeObjects(theirs, [CanvasObjectId("a")]);
  removeObjects(mine, [CanvasObjectId("a")]);

  expect(readCanvas(mine).objects).toEqual([]);
  expect(readCanvas(theirs).objects).toEqual([]);
});

describe("元に戻す・やり直す", () => {
  test("まとめて消したカードは、1 回で元の位置に戻り、他人にも戻る", () => {
    const { mine, theirs } = connected();
    addObjects(mine, [card("a", 1, 2), card("b", 3, 4)]);
    const history = createHistory(mine);

    removeObjects(mine, [CanvasObjectId("a"), CanvasObjectId("b")]);
    history.undo();

    expect(readCanvas(mine).objects).toEqual([card("a", 1, 2), card("b", 3, 4)]);
    expect(readCanvas(theirs)).toEqual(readCanvas(mine));
  });

  test("置いたカードを元に戻すと消え、やり直すとまた現れる", () => {
    const doc = new Y.Doc();
    const history = createHistory(doc);

    addObjects(doc, [card("a")]);
    history.undo();
    expect(readCanvas(doc).objects).toEqual([]);

    history.redo();
    expect(readCanvas(doc).objects).toEqual([card("a")]);
  });

  test("続けて置いたカードは、1 回に 1 枚ずつ戻る", () => {
    const doc = new Y.Doc();
    const history = createHistory(doc);

    addObjects(doc, [card("a")]);
    addObjects(doc, [card("b")]);
    history.undo();

    expect(readCanvas(doc).objects).toEqual([card("a")]);
  });

  test("まとめて動かしたカードは、1 回で元の位置と重なり順に戻る", () => {
    const doc = new Y.Doc();
    addObjects(doc, [card("a", 0, 0, 1), card("b", 10, 0, 2)]);
    const history = createHistory(doc);

    moveObjects(doc, [move("a", 1, 2, 3), move("b", 3, 4, 4)]);
    history.undo();

    expect(readCanvas(doc).objects).toEqual([card("a", 0, 0, 1), card("b", 10, 0, 2)]);
  });

  test("他人が置いたカードは、元に戻しても消えない", () => {
    const { mine, theirs } = connected();
    const history = createHistory(mine);

    addObjects(theirs, [card("a")]);
    history.undo();

    expect(readCanvas(mine).objects).toEqual([card("a")]);
  });

  test("自分が動かしたカードを後から他人が動かしたら、元に戻しても他人の位置が残る", () => {
    const { mine, theirs } = connected();
    addObjects(mine, [card("a")]);
    const history = createHistory(mine);

    moveObjects(mine, [move("a", 1, 1)]);
    moveObjects(theirs, [move("a", 9, 9)]);
    history.undo();

    expect(readCanvas(mine).objects).toEqual([card("a", 9, 9)]);
    expect(readCanvas(theirs)).toEqual(readCanvas(mine));
  });

  test("元に戻した結果は、他人にも届く", () => {
    const { mine, theirs } = connected();
    const history = createHistory(mine);

    addObjects(mine, [card("a")]);
    history.undo();

    expect(readCanvas(theirs).objects).toEqual([]);
  });
});
