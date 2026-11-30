import { useEffect, useState } from "react";
import type * as Y from "yjs";

import type { BoardId } from "@/domain/value-objects/board-id";
import { addObjects, moveObject, readCanvas } from "@/features/canvas/canvas-document";
import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { Canvas, CanvasObject, Position } from "@/features/canvas/domain/model";
import { openDocument } from "@/infrastructure/collab/collab";

/**
 * ボードの中身を collab から読み、書いた変更を他人に送る。サーバーと最初に同期し終えるまでは null を返す。
 * ボードを替えるときは、呼ぶ側が key で描き直す。前のボードのキャンバスを次のボードの id で書かないため。
 */
export function useCanvas(boardId: BoardId) {
  const [opened, setOpened] = useState<{ doc: Y.Doc; canvas: Canvas } | null>(null);

  useEffect(
    () => openDocument(boardId, (doc) => setOpened({ doc, canvas: readCanvas(doc) })),
    [boardId],
  );

  if (opened === null) return null;
  const { doc, canvas } = opened;
  return {
    canvas,
    add: (items: readonly CanvasObject[]) => addObjects(doc, items),
    move: (id: CanvasObjectId, to: Position) => moveObject(doc, id, to),
  };
}
