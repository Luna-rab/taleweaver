import type { BoardId } from "../../value-objects/board-id.js";
import type { BoardName } from "../../value-objects/board-name.js";
import type { CanvasId } from "../../value-objects/canvas-id.js";
import type { CanvasName } from "../../value-objects/canvas-name.js";

export type BoardCreated = { readonly type: "BoardCreated"; readonly boardId: BoardId };

export type BoardRenamed = {
  readonly type: "BoardRenamed";
  readonly boardId: BoardId;
  readonly before: BoardName;
  readonly after: BoardName;
};

/** application は state を save ではなく repository の remove に渡し、行を消す。 */
export type BoardDeleted = { readonly type: "BoardDeleted"; readonly boardId: BoardId };

/** ボードを作ったときの最初のキャンバスも、このイベントで表す。 */
export type CanvasAdded = {
  readonly type: "CanvasAdded";
  readonly boardId: BoardId;
  readonly canvasId: CanvasId;
};

export type CanvasRenamed = {
  readonly type: "CanvasRenamed";
  readonly boardId: BoardId;
  readonly canvasId: CanvasId;
  readonly before: CanvasName;
  readonly after: CanvasName;
};

/** before と after は並びの位置（0 始まり）。 */
export type CanvasMoved = {
  readonly type: "CanvasMoved";
  readonly boardId: BoardId;
  readonly canvasId: CanvasId;
  readonly before: number;
  readonly after: number;
};

export type CanvasDuplicated = {
  readonly type: "CanvasDuplicated";
  readonly boardId: BoardId;
  readonly canvasId: CanvasId;
  readonly sourceCanvasId: CanvasId;
};

export type CanvasRemoved = {
  readonly type: "CanvasRemoved";
  readonly boardId: BoardId;
  readonly canvasId: CanvasId;
};

export type BoardEvent =
  | BoardCreated
  | BoardRenamed
  | BoardDeleted
  | CanvasAdded
  | CanvasRenamed
  | CanvasMoved
  | CanvasDuplicated
  | CanvasRemoved;
