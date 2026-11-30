import { expect, test } from "vitest";
import * as Y from "yjs";

import { readCanvas, writePlacements } from "@/features/canvas/canvas-document";

test("書いた置き場所を読める。同じ id を書くと置き換える", () => {
  const doc = new Y.Doc();

  writePlacements(doc, [
    { id: "a", cardId: "card-1", position: { x: 0, y: 0 } },
    { id: "b", cardId: "card-1", position: { x: 10, y: 0 } },
  ]);
  writePlacements(doc, [{ id: "b", cardId: "card-1", position: { x: 50, y: 60 } }]);

  expect(readCanvas(doc).placements).toEqual([
    { id: "a", cardId: "card-1", position: { x: 0, y: 0 } },
    { id: "b", cardId: "card-1", position: { x: 50, y: 60 } },
  ]);
});

test("ほかのクライアントが書いた形の合わない値は、置いていないとみなす", () => {
  const doc = new Y.Doc();
  doc.getMap("placements").set("broken", { cardId: "card-1", x: "0" });
  writePlacements(doc, [{ id: "a", cardId: "card-1", position: { x: 0, y: 0 } }]);

  expect(readCanvas(doc).placements.map((p) => p.id)).toEqual(["a"]);
});

test("書いた変更は、ほかのドキュメントに送ると同じキャンバスになる", () => {
  const mine = new Y.Doc();
  const theirs = new Y.Doc();
  mine.on("update", (update: Uint8Array) => Y.applyUpdate(theirs, update));

  writePlacements(mine, [{ id: "a", cardId: "card-1", position: { x: 5, y: 6 } }]);

  expect(readCanvas(theirs)).toEqual(readCanvas(mine));
});
