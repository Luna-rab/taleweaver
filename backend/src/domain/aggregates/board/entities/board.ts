import type { BoardId } from "../../../value-objects/board-id.js";
import type { BoardName } from "../../../value-objects/board-name.js";
import type { Canvas } from "./canvas.js";

/**
 * カードを並べて考えるためのボード。backend はどのボードがあるかと名前、持っているキャンバスの名前と並び順だけを持つ。
 * カードの置き場所などの中身は collab の Yjs のドキュメントが持つ（docs/board-aggregate.md）。
 */
export type Board = {
  readonly id: BoardId;
  /** 楽観ロックの版番号。集約は書き換えず、repository の save が読んだときの版と比べて 1 上げる。 */
  readonly version: number;
  readonly name: BoardName;
  /** 画面に並べる順。ボードは必ず 1 つ以上のキャンバスを持つ。 */
  readonly canvases: readonly [Canvas, ...Canvas[]];
  readonly createdAt: Date;
  /** 名前を変えた時刻。キャンバスの追加や並べ替え、中身の編集では進まない。 */
  readonly updatedAt: Date;
};
