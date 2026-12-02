import { useEffect, useState } from "react";
import * as Y from "yjs";

import type { BoardId } from "@/domain/value-objects/board-id";
import type { CardId } from "@/domain/value-objects/card-id";
import {
  createHistory,
  readRawCanvas,
  updateCanvas,
} from "@/features/canvas/adapters/canvas-document";
import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import {
  type CanvasItem,
  interpretCanvas,
  type Pile,
} from "@/features/canvas/domain/canvas/canvas";
import { type Command, decide } from "@/features/canvas/domain/commands/command";
import type { Move } from "@/features/canvas/domain/commands/move";
import type { Position } from "@/features/canvas/domain/position";
import type { RawCanvas, RawCanvasObject } from "@/features/canvas/domain/raw/raw-canvas";
import { openDocument } from "@/infrastructure/collab/collab";

/**
 * ボードの中身を collab から読み、書いた変更を他人に送る。サーバーと最初に同期し終えるまでは null を返す。
 * 読んだそのままの RawCanvas はここから外に出さず、規則を守った形に読み替えた Canvas だけを返す。
 * 書く操作は edit の関数で頼む。コマンドを作るのはここだけで、何を書くかは、書く直前に Yjs から読んだ値で決める。
 * 自分の操作は元に戻し、やり直せる。履歴はボードを開いている間だけ持ち、開き直すと消える。
 * ボードを替えるときは、呼ぶ側が key で描き直す。前のボードのキャンバスを次のボードの id で書かないため。
 */
export function useCanvas(boardId: BoardId) {
  const [opened, setOpened] = useState<{
    doc: Y.Doc;
    history: Y.UndoManager;
    raw: RawCanvas;
  } | null>(null);

  useEffect(() => {
    const doc = new Y.Doc();
    const history = createHistory(doc);
    const close = openDocument(boardId, doc, () =>
      setOpened({ doc, history, raw: readRawCanvas(doc) }),
    );
    return () => {
      close();
      history.destroy();
      doc.destroy();
    };
  }, [boardId]);

  if (opened === null) return null;
  const { doc, history, raw } = opened;
  const dispatch = (command: Command) => updateCanvas(doc, (latest) => decide(latest, command));
  return {
    canvas: interpretCanvas(raw),
    edit: {
      addCard: (cardId: CardId, center: Position) => dispatch({ kind: "add-card", cardId, center }),
      paste: (objects: readonly RawCanvasObject[], at: Position | null) =>
        dispatch({ kind: "paste", objects, at }),
      move: (moves: readonly Move[]) => dispatch({ kind: "move", moves }),
      drop: (moves: readonly Move[], point: Position, armed: CanvasObjectId | null) =>
        dispatch({ kind: "drop", moves, point, armed }),
      gather: (items: readonly CanvasItem[]) => dispatch({ kind: "gather", ids: ids(items) }),
      dissolve: (piles: readonly Pile[]) => dispatch({ kind: "dissolve", piles: ids(piles) }),
      remove: (items: readonly CanvasItem[]) => dispatch({ kind: "remove", ids: ids(items) }),
    },
    undo: () => history.undo(),
    redo: () => history.redo(),
  };
}

const ids = (items: readonly { readonly id: CanvasObjectId }[]) => items.map((i) => i.id);

/** キャンバスに書く操作。useCanvas が返す。 */
export type CanvasEdit = NonNullable<ReturnType<typeof useCanvas>>["edit"];
