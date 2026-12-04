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
  type Canvas,
  type CanvasItem,
  type CanvasObject,
  type Frame,
  interpretCanvas,
  type Pile,
} from "@/features/canvas/domain/canvas/canvas";
import { type Command, decide } from "@/features/canvas/domain/commands/command";
import type { Move } from "@/features/canvas/domain/commands/move";
import { dropPreview, dropTargetAt } from "@/features/canvas/domain/commands/pile";
import type { FrameColor } from "@/features/canvas/domain/frame-color";
import type { Position } from "@/features/canvas/domain/position";
import { draggedBy, lockedBy } from "@/features/canvas/domain/presence";
import type { RawCanvas, RawCanvasObject } from "@/features/canvas/domain/raw/raw-canvas";
import { usePresence } from "@/features/canvas/use-presence";
import { type Awareness, openDocument } from "@/infrastructure/collab/collab";

/**
 * ボードの中身を collab から読み、書いた変更を他人に送る。サーバーと最初に同期し終えるまでは null を返す。
 * 読んだそのままの RawCanvas はここから外に出さず、規則を守った形に読み替えた Canvas だけを返す。
 * 書く操作は edit の関数で頼む。コマンドを作るのはここだけで、何を書くかは、書く直前に Yjs から読んだ値で決める。
 * presence で、ほかの人のカーソル・選択・ドラッグを読み、自分のものを配る。
 * 自分の操作は元に戻し、やり直せる。履歴はボードを開いている間だけ持ち、開き直すと消える。
 * ボードを替えるときは、呼ぶ側が key で描き直す。前のボードのキャンバスを次のボードの id で書かないため。
 */
export function useCanvas(boardId: BoardId) {
  const [opened, setOpened] = useState<{
    doc: Y.Doc;
    history: Y.UndoManager;
    awareness: Awareness;
    raw: RawCanvas;
    canvas: Canvas;
  } | null>(null);
  // 同期し終えるまではキャンバスを描かないので、ほかの人の状態もそれまで配らない
  const presence = usePresence(opened?.awareness ?? null);

  useEffect(() => {
    const doc = new Y.Doc();
    const history = createHistory(doc);
    // onChange は同期し終えてから呼ばれるので、そのときには connection が入っている。
    // キャンバスはドキュメントが変わったときだけ読み替える。ほかの人のカーソルが動くたびに読み替えないため
    const connection = openDocument(boardId, doc, () => {
      const raw = readRawCanvas(doc);
      setOpened({
        doc,
        history,
        awareness: connection.awareness,
        raw,
        canvas: interpretCanvas(raw),
      });
    });
    return () => {
      connection.close();
      history.destroy();
      doc.destroy();
    };
  }, [boardId]);

  if (opened === null) return null;
  const { doc, history, raw, canvas } = opened;
  const dispatch = (command: Command) => updateCanvas(doc, (latest) => decide(latest, command));
  const draggedByOthers = draggedBy(presence.others);
  // ほかの人がドラッグしているもの。domain の判定から外すのはここだけで、React Flow の操作から外すのは
  // useObjectFlowNodes が受け取って行う
  const locked = lockedBy(draggedByOthers, canvas);
  return {
    canvas,
    draggedByOthers,
    locked,
    /** ドラッグしたものを point で離すと束に入る相手。ロックしているものは相手にしない。 */
    dropTargetAt: (ids: readonly CanvasObjectId[], point: Position) =>
      dropTargetAt(canvas, ids, point, locked),
    /** ドラッグしているものを今 point で離したときのキャンバス。書かずに、見せるのだけに使う。 */
    dropPreview: (moves: readonly Move[], point: Position) =>
      dropPreview(raw, moves, point, locked),
    edit: {
      addCard: (cardId: CardId, center: Position) => dispatch({ kind: "add-card", cardId, center }),
      addFrame: (at: Position) => dispatch({ kind: "add-frame", at }),
      renameFrame: (frame: Frame, name: string) =>
        dispatch({ kind: "rename-frame", id: frame.id, name }),
      recolorFrame: (frame: Frame, color: FrameColor) =>
        dispatch({ kind: "recolor-frame", id: frame.id, color }),
      paste: (objects: readonly RawCanvasObject[], at: Position | null) =>
        dispatch({ kind: "paste", objects, at }),
      move: (moves: readonly Move[]) => dispatch({ kind: "move", moves }),
      drop: (moves: readonly Move[], point: Position, armed: CanvasObjectId | null) =>
        dispatch({ kind: "drop", moves, point, armed, locked }),
      gather: (items: readonly CanvasItem[]) => dispatch({ kind: "gather", ids: ids(items) }),
      dissolve: (piles: readonly Pile[]) => dispatch({ kind: "dissolve", piles: ids(piles) }),
      remove: (objects: readonly CanvasObject[]) => dispatch({ kind: "remove", ids: ids(objects) }),
    },
    presence,
    undo: () => history.undo(),
    redo: () => history.redo(),
  };
}

const ids = (items: readonly { readonly id: CanvasObjectId }[]) => items.map((i) => i.id);

/** useCanvas が、ボードを開き終えてから返すもの。 */
export type OpenedCanvas = NonNullable<ReturnType<typeof useCanvas>>;

/** キャンバスに書く操作。useCanvas が返す。 */
export type CanvasEdit = OpenedCanvas["edit"];
