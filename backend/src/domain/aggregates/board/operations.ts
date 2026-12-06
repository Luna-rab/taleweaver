import type { BoardId } from "../../value-objects/board-id.js";
import type { CanvasId } from "../../value-objects/canvas-id.js";
import type { Board } from "./entities/board.js";

/** Board 集約が判断のために必要とする操作。application が ports の実装から組み立てて渡す。 */
export type BoardOperations = {
  findById(id: BoardId): Promise<Board | null>;
  newBoardId(): BoardId;
  newCanvasId(): CanvasId;
};
