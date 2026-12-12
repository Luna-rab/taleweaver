import { afterEach, expect, test } from "vitest";
import { applyAwarenessUpdate, Awareness, encodeAwarenessUpdate } from "y-protocols/awareness";
import * as Y from "yjs";

import { readOthers, writeOwn } from "@/features/canvas/adapters/presence";
import { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { Presence } from "@/features/canvas/domain/presence";

const opened: Awareness[] = [];
const open = () => {
  const awareness = new Awareness(new Y.Doc());
  opened.push(awareness);
  return awareness;
};
afterEach(() => opened.splice(0).forEach((a) => a.destroy()));

/** from の自分の状態を、to に届ける。 */
const deliver = (from: Awareness, to: Awareness) =>
  applyAwarenessUpdate(to, encodeAwarenessUpdate(from, [from.clientID]), "test");

const presence: Presence = {
  guest: { name: "ゲスト 1234", color: "sky" },
  cursor: { x: 10, y: 20 },
  selection: [CanvasObjectId("a")],
  dragging: [{ id: CanvasObjectId("a"), to: { x: 30, y: 40 } }],
  editing: CanvasObjectId("t"),
};

test("編集中のテキストを配らない前の版の人は、何も編集していないとみなす", () => {
  const mine = open();
  const theirs = open();
  const { editing: _editing, ...old } = presence;
  theirs.setLocalState(old);
  deliver(theirs, mine);

  expect(readOthers(mine)).toEqual([{ ...presence, editing: null, client: theirs.clientID }]);
});

test("ほかの人の状態を読み、自分の状態は読まない", () => {
  const mine = open();
  const theirs = open();
  writeOwn(mine, { ...presence, guest: { name: "自分", color: "red" } });
  writeOwn(theirs, presence);
  deliver(theirs, mine);

  expect(readOthers(mine)).toEqual([{ ...presence, client: theirs.clientID }]);
});

test("形が合わない人は読み飛ばす", () => {
  const mine = open();
  const theirs = open();
  theirs.setLocalState({ guest: { name: "古い版", color: "black" } });
  deliver(theirs, mine);

  expect(readOthers(mine)).toEqual([]);
});
