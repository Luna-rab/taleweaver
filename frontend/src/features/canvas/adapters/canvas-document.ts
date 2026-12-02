import * as Y from "yjs";

import {
  type ObjectFieldsInput,
  parseObjectFields,
} from "@/features/canvas/adapters/object-fields";
import { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { Canvas, CanvasObject, Position } from "@/features/canvas/domain/model";

// ドキュメントに持つ形と、形を変えるときの注意は frontend/docs/board.md にある。
const OBJECTS = "objects";

const objects = (doc: Y.Doc) => doc.getMap<unknown>(OBJECTS);

/**
 * 自分の操作で書いた変更に付ける印（transaction の origin）。元に戻すのは、この印の付いた変更だけにする。
 * 他人の変更は collab から届くときに provider の印が付くので、元に戻す対象に入らない。
 */
const LOCAL = Symbol("local");

/**
 * 自分の操作を元に戻し、やり直す履歴を作る。他人の変更は戻さない。
 * 自分が書いた欄を後から他人が書き換えていたら、Yjs はその欄を戻さず、他人の変更を残す。
 * 操作 1 回（1 つの transaction）を 1 段にする。Yjs の既定は 500ms 以内の変更を 1 段にまとめるので、
 * 続けて置いた 2 枚のカードが 1 回で消えてしまう。
 */
export function createHistory(doc: Y.Doc): Y.UndoManager {
  return new Y.UndoManager(objects(doc), { trackedOrigins: new Set([LOCAL]), captureTimeout: 0 });
}

/** ドキュメントからキャンバスを読む。他人のクライアントが書いた値なので確かめ、形が合わないオブジェクトはないとみなす。 */
export function readCanvas(doc: Y.Doc): Canvas {
  return {
    objects: [...objects(doc).entries()].flatMap(([id, value]) =>
      value instanceof Y.Map
        ? parseObjectFields(value.toJSON()).map((fields) => ({ id: CanvasObjectId(id), ...fields }))
        : [],
    ),
  };
}

/** オブジェクトを足す。まとめて 1 つの変更として他人に送る。 */
export function addObjects(doc: Y.Doc, items: readonly CanvasObject[]): void {
  doc.transact(() => {
    items.forEach(({ id, ...fields }) =>
      objects(doc).set(id, new Y.Map(Object.entries(fields satisfies ObjectFieldsInput))),
    );
  }, LOCAL);
}

/** オブジェクトを消す。まとめて 1 つの変更として他人に送る。他人が先に消していたものは何もしない。 */
export function removeObjects(doc: Y.Doc, ids: readonly CanvasObjectId[]): void {
  doc.transact(() => {
    ids.forEach((id) => objects(doc).delete(id));
  }, LOCAL);
}

export type Move = { readonly id: CanvasObjectId; readonly to: Position; readonly z: number };

/**
 * オブジェクトの位置と重なり順だけを書く。まとめて動かした分を 1 つの変更として他人に送る。
 * ほかの欄は書かないので、他人が同時にほかの欄を変えても両方残る。他人が先に消していたものには何も書かない。
 */
export function moveObjects(doc: Y.Doc, moves: readonly Move[]): void {
  doc.transact(() => {
    moves.forEach(({ id, to, z }) => {
      const object = objects(doc).get(id);
      if (!(object instanceof Y.Map)) return;
      object.set("position", to);
      object.set("z", z);
    });
  }, LOCAL);
}
