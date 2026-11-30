import { useEffect, useState } from "react";
import type * as Y from "yjs";

import type { Canvas, Placement, Position } from "@/features/canvas/canvas";
import { readCanvas, writePlacements } from "@/features/canvas/canvas-document";
import { openDocument } from "@/infrastructure/collab/collab";

/**
 * ボードの中身を collab から読み、書いた変更を他人に送る。サーバーと最初に同期し終えるまでは null を返す。
 * ボードを替えるときは、呼ぶ側が key で描き直す。前のボードのキャンバスを次のボードの id で書かないため。
 */
export function useCanvas(boardId: string) {
  const [opened, setOpened] = useState<{ doc: Y.Doc; canvas: Canvas } | null>(null);

  useEffect(
    () => openDocument(boardId, (doc) => setOpened({ doc, canvas: readCanvas(doc) })),
    [boardId],
  );

  if (opened === null) return null;
  const { doc, canvas } = opened;
  return {
    canvas,
    place: (items: readonly Placement[]) => writePlacements(doc, items),
    moveCard: (placementId: string, position: Position) =>
      writePlacements(
        doc,
        canvas.placements.flatMap((p) => (p.id === placementId ? [{ ...p, position }] : [])),
      ),
  };
}
