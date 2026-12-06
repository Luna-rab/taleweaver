import type { CanvasId } from "../../value-objects/canvas-id.js";

// name は利用者が入れた値のまま渡す。前後の空白は集約が除く。at は application が now で決めた時刻。

/** static な execute が受けるコマンド。Factory として、新しいボードに結び付いた集約を返す。 */
export type BoardFactoryCommand = CreateBoard;

/** 1 つのボードに結び付いた集約のインスタンスに送るコマンド。保存済みのボードは load で集約にする。 */
export type BoardCommand =
  | RenameBoard
  | DeleteBoard
  | AddCanvas
  | RenameCanvas
  | MoveCanvas
  | DuplicateCanvas
  | RemoveCanvas;

/** ボードと、その最初のキャンバスを作る。 */
export type CreateBoard = {
  readonly type: "CreateBoard";
  readonly name: string;
  readonly at: Date;
};

export type RenameBoard = {
  readonly type: "RenameBoard";
  readonly name: string;
  readonly at: Date;
};

export type DeleteBoard = { readonly type: "DeleteBoard" };

/** 新しいキャンバスを末尾に足す。 */
export type AddCanvas = { readonly type: "AddCanvas" };

export type RenameCanvas = {
  readonly type: "RenameCanvas";
  readonly canvasId: CanvasId;
  readonly name: string;
};

/** キャンバスを、並びの index 番目（0 始まり）に動かす。並び全体を送らせないのは、古い並びを送った要求が、その間に足されたキャンバスを消さないため。 */
export type MoveCanvas = {
  readonly type: "MoveCanvas";
  readonly canvasId: CanvasId;
  readonly index: number;
};

/** キャンバスの写しを、写し元のすぐ後ろに足す。backend が作るのは名前と並びだけで、中身は frontend が collab で写す。 */
export type DuplicateCanvas = { readonly type: "DuplicateCanvas"; readonly canvasId: CanvasId };

export type RemoveCanvas = { readonly type: "RemoveCanvas"; readonly canvasId: CanvasId };
