import { describe, expect, test, vi } from "vitest";
import * as Y from "yjs";

import { CardId } from "@/domain/value-objects/card-id";
import {
  createHistory,
  readRawCanvas,
  updateCanvas,
} from "@/features/canvas/adapters/canvas-document";
import { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import { type CanvasChange, noChange, type ObjectPatch } from "@/features/canvas/domain/raw/change";
import type {
  RawCanvas,
  RawCanvasObject,
  RawCard,
  RawPile,
} from "@/features/canvas/domain/raw/raw-canvas";

const card = (id: string, x = 0, y = 0, z = 0): RawCard => ({
  id: CanvasObjectId(id),
  kind: "card",
  cardId: CardId("card-1"),
  position: { x, y },
  z,
  pile: null,
  frame: null,
});

const pile = (id: string): RawPile => ({
  id: CanvasObjectId(id),
  kind: "pile",
  position: { x: 0, y: 0 },
  z: 0,
  frame: null,
});

/** 今の値によらず、決まった変更を書く。 */
const writeChange = (doc: Y.Doc, change: CanvasChange) => updateCanvas(doc, () => change);
const add = (doc: Y.Doc, objects: RawCanvasObject[]) =>
  writeChange(doc, { ...noChange, add: objects });
const update = (doc: Y.Doc, patches: ObjectPatch[]) =>
  writeChange(doc, { ...noChange, update: patches });
const remove = (doc: Y.Doc, ids: string[]) =>
  writeChange(doc, { ...noChange, remove: ids.map(CanvasObjectId) });
/** カードを動かす変更。 */
const move = (id: string, x: number, y: number, z = 0) =>
  ({
    id: CanvasObjectId(id),
    kind: "card",
    position: { x, y },
    z,
  }) as const satisfies ObjectPatch;

/** 2 つのドキュメントの間で、互いの変更を届け合う。 */
function connected() {
  const mine = new Y.Doc();
  const theirs = new Y.Doc();
  mine.on("update", (u: Uint8Array) => Y.applyUpdate(theirs, u));
  theirs.on("update", (u: Uint8Array) => Y.applyUpdate(mine, u));
  return { mine, theirs };
}

test("足したオブジェクトを読め、書き換えると渡した欄だけが変わる", () => {
  const doc = new Y.Doc();

  add(doc, [card("a"), card("b", 10, 0)]);
  update(doc, [move("b", 50, 60, 3)]);

  expect(readRawCanvas(doc).objects).toEqual([card("a"), card("b", 50, 60, 3)]);
});

test("種類の違うオブジェクトには書かない", () => {
  const doc = new Y.Doc();

  add(doc, [card("a")]);
  update(doc, [{ id: CanvasObjectId("a"), kind: "frame", name: "枠の名前" }]);

  const written = doc.getMap<Y.Map<unknown>>("objects").get("a")!;
  expect(written.has("name")).toBe(false);
  expect(readRawCanvas(doc).objects).toEqual([card("a")]);
});

test("値が undefined の欄は書かない", () => {
  const doc = new Y.Doc();

  add(doc, [card("a")]);
  update(doc, [{ ...move("a", 5, 5), z: undefined }]);

  expect(readRawCanvas(doc).objects).toEqual([card("a", 5, 5)]);
});

test("同じ変更で足したものは、その変更の中で書き換えられる", () => {
  const doc = new Y.Doc();

  writeChange(doc, { ...noChange, add: [card("a")], update: [move("a", 7, 8)] });

  expect(readRawCanvas(doc).objects).toEqual([card("a", 7, 8)]);
});

test("束と、束に入ったカードを読み書きできる", () => {
  const doc = new Y.Doc();

  add(doc, [pile("p"), card("a")]);
  update(doc, [{ id: CanvasObjectId("a"), kind: "card", pile: CanvasObjectId("p") }]);

  expect(readRawCanvas(doc).objects).toEqual([pile("p"), { ...card("a"), pile: "p" }]);
});

test("足す・書き換える・消すをまとめた変更は、1 つの変更として他人に届く", () => {
  const doc = new Y.Doc();
  add(doc, [card("a"), card("b")]);
  const onUpdate = vi.fn();
  doc.on("update", onUpdate);

  writeChange(doc, { add: [card("c")], update: [move("a", 1, 2)], remove: [CanvasObjectId("b")] });

  expect(onUpdate).toHaveBeenCalledTimes(1);
  expect(readRawCanvas(doc).objects).toEqual([card("a", 1, 2), card("c")]);
});

test("書く変更は、書く直前に読んだ値から決める。他人の変更が届いていれば、それも見る", () => {
  const { mine, theirs } = connected();
  add(theirs, [card("a", 1, 2)]);
  let seen: RawCanvas | undefined;

  updateCanvas(mine, (raw) => {
    seen = raw;
    return noChange;
  });

  expect(seen).toEqual({ objects: [card("a", 1, 2)] });
});

test("形の合わないオブジェクトと、知らない kind のオブジェクトは、ないとみなす", () => {
  const doc = new Y.Doc();
  const objects = doc.getMap("objects");
  objects.set("broken", new Y.Map(Object.entries({ kind: "card", position: { x: "0", y: 0 } })));
  objects.set("future", new Y.Map(Object.entries({ kind: "frame", position: { x: 0, y: 0 } })));
  objects.set("plain", { kind: "card", cardId: "card-1", position: { x: 0, y: 0 } });
  add(doc, [card("a")]);

  expect(readRawCanvas(doc).objects.map((o) => o.id)).toEqual(["a"]);
});

test("重なり順と束を持つ前に書いたカードは、いちばん下にあり、束に入っていないとみなす", () => {
  const doc = new Y.Doc();
  doc
    .getMap("objects")
    .set(
      "old",
      new Y.Map(Object.entries({ kind: "card", cardId: "card-1", position: { x: 0, y: 0 } })),
    );

  expect(readRawCanvas(doc).objects).toEqual([card("old")]);
});

test("色を持たない枠と、知らない色の枠は、灰色の枠とみなす", () => {
  const doc = new Y.Doc();
  const frame = { kind: "frame", position: { x: 0, y: 0 }, z: 0, name: "枠" };
  doc.getMap("objects").set("old", new Y.Map(Object.entries(frame)));
  doc.getMap("objects").set("future", new Y.Map(Object.entries({ ...frame, color: "gold" })));

  expect(readRawCanvas(doc).objects.map((o) => (o.kind === "frame" ? o.color : undefined))).toEqual(
    ["gray", "gray"],
  );
});

test("他人が先に消したオブジェクトを書き換えても、何も書かない", () => {
  const doc = new Y.Doc();

  update(doc, [move("gone", 1, 1)]);

  expect(doc.getMap("objects").size).toBe(0);
});

test("書いた変更は他人に届き、同じキャンバスになる", () => {
  const { mine, theirs } = connected();

  add(mine, [card("a")]);
  update(theirs, [move("a", 5, 6)]);

  expect(readRawCanvas(mine)).toEqual(readRawCanvas(theirs));
  expect(readRawCanvas(mine).objects).toEqual([card("a", 5, 6)]);
});

test("同じオブジェクトの別の欄を同時に変えると、両方が残る", () => {
  const mine = new Y.Doc();
  const theirs = new Y.Doc();
  add(mine, [card("a")]);
  Y.applyUpdate(theirs, Y.encodeStateAsUpdate(mine));

  // 届け合う前に、それぞれが別の欄を書く
  update(mine, [move("a", 5, 6)]);
  (theirs.getMap("objects").get("a") as Y.Map<unknown>).set("cardId", "card-2");
  Y.applyUpdate(theirs, Y.encodeStateAsUpdate(mine));
  Y.applyUpdate(mine, Y.encodeStateAsUpdate(theirs));

  expect(readRawCanvas(mine).objects).toEqual([{ ...card("a", 5, 6), cardId: CardId("card-2") }]);
  expect(readRawCanvas(theirs)).toEqual(readRawCanvas(mine));
});

test("他人が先に消したオブジェクトを消しても、何も起きない", () => {
  const { mine, theirs } = connected();
  add(mine, [card("a")]);

  remove(theirs, ["a"]);
  remove(mine, ["a"]);

  expect(readRawCanvas(mine).objects).toEqual([]);
  expect(readRawCanvas(theirs).objects).toEqual([]);
});

describe("元に戻す・やり直す", () => {
  test("まとめて消したカードは、1 回で元の位置に戻り、他人にも戻る", () => {
    const { mine, theirs } = connected();
    add(mine, [card("a", 1, 2), card("b", 3, 4)]);
    const history = createHistory(mine);

    remove(mine, ["a", "b"]);
    history.undo();

    expect(readRawCanvas(mine).objects).toEqual([card("a", 1, 2), card("b", 3, 4)]);
    expect(readRawCanvas(theirs)).toEqual(readRawCanvas(mine));
  });

  test("置いたカードを元に戻すと消え、やり直すとまた現れる", () => {
    const doc = new Y.Doc();
    const history = createHistory(doc);

    add(doc, [card("a")]);
    history.undo();
    expect(readRawCanvas(doc).objects).toEqual([]);

    history.redo();
    expect(readRawCanvas(doc).objects).toEqual([card("a")]);
  });

  test("続けて置いたカードは、1 回に 1 枚ずつ戻る", () => {
    const doc = new Y.Doc();
    const history = createHistory(doc);

    add(doc, [card("a")]);
    add(doc, [card("b")]);
    history.undo();

    expect(readRawCanvas(doc).objects).toEqual([card("a")]);
  });

  test("束を作った変更は、1 回で束を作る前に戻る", () => {
    const doc = new Y.Doc();
    add(doc, [card("a", 0, 0, 1), card("b", 10, 0, 2)]);
    const history = createHistory(doc);

    writeChange(doc, {
      add: [pile("p")],
      update: [
        { id: CanvasObjectId("a"), kind: "card", pile: CanvasObjectId("p") },
        { ...move("b", 0, 22, 3), pile: CanvasObjectId("p") },
      ],
      remove: [],
    });
    history.undo();

    expect(readRawCanvas(doc).objects).toEqual([card("a", 0, 0, 1), card("b", 10, 0, 2)]);
  });

  test("他人が置いたカードは、元に戻しても消えない", () => {
    const { mine, theirs } = connected();
    const history = createHistory(mine);

    add(theirs, [card("a")]);
    history.undo();

    expect(readRawCanvas(mine).objects).toEqual([card("a")]);
  });

  test("自分が動かしたカードを後から他人が動かしたら、元に戻しても他人の位置が残る", () => {
    const { mine, theirs } = connected();
    add(mine, [card("a")]);
    const history = createHistory(mine);

    update(mine, [move("a", 1, 1)]);
    update(theirs, [move("a", 9, 9)]);
    history.undo();

    expect(readRawCanvas(mine).objects).toEqual([card("a", 9, 9)]);
    expect(readRawCanvas(theirs)).toEqual(readRawCanvas(mine));
  });

  test("元に戻した結果は、他人にも届く", () => {
    const { mine, theirs } = connected();
    const history = createHistory(mine);

    add(mine, [card("a")]);
    history.undo();

    expect(readRawCanvas(theirs).objects).toEqual([]);
  });
});
