import * as Y from "yjs";

import {
  type ObjectFieldsInput,
  parseObjectFields,
} from "@/features/canvas/adapters/object-fields";
import { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { CanvasChange } from "@/features/canvas/domain/raw/change";
import type { RawCanvas } from "@/features/canvas/domain/raw/raw-canvas";
import { withoutUndefined } from "@/lib/without-undefined";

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
export function readRawCanvas(doc: Y.Doc): RawCanvas {
  return {
    objects: [...objects(doc).entries()].flatMap(([id, value]) =>
      value instanceof Y.Map
        ? parseObjectFields(value.toJSON()).map((fields) => ({ id: CanvasObjectId(id), ...fields }))
        : [],
    ),
  };
}

/**
 * キャンバスを書き換える。1 つの transaction の中で今の値を読み、decide で書く変更を決めて書く。
 * 画面が最後に描いたときの値ではなく、書く直前の値で決めるため。まとめて 1 つの変更として他人に送り、
 * 元に戻すときも 1 回で戻る。
 */
export function updateCanvas(doc: Y.Doc, decide: (raw: RawCanvas) => CanvasChange): void {
  doc.transact(() => writeChange(doc, decide(readRawCanvas(doc))), LOCAL);
}

/**
 * 変更を書く。足す・書き換える・消すの順に書く。
 * 書き換えは渡した欄だけを書くので、他人が同時にほかの欄を変えても両方残る。
 * 他人が先に消していたものは、書き換えも消すこともしない。種類が変更の kind と違うものには書かない
 * （applyChange と同じ）。枠の名前を変える操作に枠でない id を渡したときに、カードに名前を書かないため。
 */
function writeChange(doc: Y.Doc, change: CanvasChange): void {
  change.add.forEach(({ id, ...fields }) =>
    objects(doc).set(id, new Y.Map(Object.entries(fields satisfies ObjectFieldsInput))),
  );
  change.update.forEach(({ id, kind, ...fields }) => {
    const object = objects(doc).get(id);
    if (!(object instanceof Y.Map) || object.get("kind") !== kind) return;
    Object.entries(withoutUndefined(fields)).forEach(([key, value]) => object.set(key, value));
  });
  change.remove.forEach((id) => objects(doc).delete(id));
}
