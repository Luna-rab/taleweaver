import type { BoardId } from "@/domain/value-objects/board-id";
import type { CanvasId } from "@/domain/value-objects/canvas-id";

/** ボードのキャンバスを開く URL。 */
export const canvasPath = (boardId: BoardId, canvasId: CanvasId) =>
  `/boards/${boardId}/canvases/${canvasId}`;
