import type { CanvasId } from "../../../value-objects/canvas-id.js";
import type { CanvasName } from "../../../value-objects/canvas-name.js";

/**
 * ボードの中でカードを並べる場所の 1 つ。backend はあることと名前と並び順だけを持ち、置いたカードなどの中身は
 * collab の、キャンバスの id を名前にした Yjs のドキュメントが持つ（docs/board-aggregate.md）。
 */
export type Canvas = {
  readonly id: CanvasId;
  readonly name: CanvasName;
};
