import type { BoardId } from "../../../value-objects/board-id.js";
import type { BoardName } from "../../../value-objects/board-name.js";

/**
 * カードを並べて考えるためのボード。backend はどのボードがあるかと名前だけを持ち、カードの置き場所などの
 * 中身は collab の Yjs のドキュメントが持つ（docs/board-aggregate.md）。
 */
export type Board = {
  readonly id: BoardId;
  /** 楽観ロックの版番号。集約は書き換えず、repository の save が読んだときの版と比べて 1 上げる。 */
  readonly version: number;
  readonly name: BoardName;
  readonly createdAt: Date;
  /** 名前を変えた時刻。中身の編集は collab が持つので、中身を変えても進まない。 */
  readonly updatedAt: Date;
};
