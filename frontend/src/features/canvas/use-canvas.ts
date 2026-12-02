import { useEffect, useState } from "react";
import * as Y from "yjs";

import type { BoardId } from "@/domain/value-objects/board-id";
import {
  addObjects,
  createHistory,
  type Move,
  moveObjects,
  readCanvas,
  removeObjects,
} from "@/features/canvas/adapters/canvas-document";
import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { Canvas, CanvasObject } from "@/features/canvas/domain/model";
import { raise } from "@/features/canvas/domain/stack-order";
import { openDocument } from "@/infrastructure/collab/collab";

/**
 * ボードの中身を collab から読み、書いた変更を他人に送る。サーバーと最初に同期し終えるまでは null を返す。
 * 自分の操作は元に戻し、やり直せる。履歴はボードを開いている間だけ持ち、開き直すと消える。
 * ボードを替えるときは、呼ぶ側が key で描き直す。前のボードのキャンバスを次のボードの id で書かないため。
 */
export function useCanvas(boardId: BoardId) {
  const [opened, setOpened] = useState<{
    doc: Y.Doc;
    history: Y.UndoManager;
    canvas: Canvas;
  } | null>(null);

  useEffect(() => {
    const doc = new Y.Doc();
    const history = createHistory(doc);
    const close = openDocument(boardId, doc, () =>
      setOpened({ doc, history, canvas: readCanvas(doc) }),
    );
    return () => {
      close();
      history.destroy();
      doc.destroy();
    };
  }, [boardId]);

  if (opened === null) return null;
  const { doc, history, canvas } = opened;
  return {
    canvas,
    // 置いたものと動かしたものは、いちばん上に重ねる
    add: (items: readonly CanvasObject[]) => addObjects(doc, raise(items, canvas.objects)),
    move: (moves: readonly Move[]) => moveObjects(doc, raise(moves, canvas.objects)),
    remove: (ids: readonly CanvasObjectId[]) => removeObjects(doc, ids),
    undo: () => history.undo(),
    redo: () => history.redo(),
  };
}
