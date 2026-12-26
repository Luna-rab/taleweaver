import { useQueryClient } from "@tanstack/react-query";
import { startTransition, useEffect, useState } from "react";
import * as Y from "yjs";

import type { CanvasId } from "@/domain/value-objects/canvas-id";
import type { CardPrint } from "@/domain/value-objects/card-print";
import {
  createHistory,
  readRawCanvas,
  updateCanvas,
} from "@/features/canvas/adapters/canvas-document";
import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import {
  type Canvas,
  type CanvasObject,
  type Frame,
  interpretCanvas,
  type Text,
} from "@/features/canvas/domain/canvas/canvas";
import { frameAt } from "@/features/canvas/domain/canvas/queries";
import { cardsAddedBy, type Command, decide } from "@/features/canvas/domain/commands/command";
import { type Dragged, dropPreview } from "@/features/canvas/domain/commands/move";
import type { FrameColor, FrameSort } from "@/features/canvas/domain/frame-settings";
import type { InkColor } from "@/features/canvas/domain/ink";
import type { Move, Position } from "@/features/canvas/domain/position";
import { draggedBy, lockedBy } from "@/features/canvas/domain/presence";
import type { RawCanvas, RawCanvasObject } from "@/features/canvas/domain/raw/raw-canvas";
import type { InputPoint } from "@/features/canvas/domain/stroke";
import type { TextSettings } from "@/features/canvas/domain/text-settings";
import { useCanvasHistory } from "@/features/canvas/use-canvas-history";
import { cachedCardCatalog, cardIdsOf, useCardCatalog } from "@/features/canvas/use-card-catalog";
import { usePresence } from "@/features/canvas/use-presence";
import { loadCards } from "@/features/catalog/use-card";
import { type Awareness, openDocument } from "@/infrastructure/collab/collab";

/** command を raw に当てるときに要るカード。置いてあるカードと、command が足すカード。 */
const cardsNeeded = (raw: RawCanvas, command: Command) => [
  ...cardIdsOf(raw),
  ...cardsAddedBy(command),
];

/**
 * キャンバスの中身を collab から読み、書いた変更を他人に送る。サーバーと最初に同期し終えるまでは null を返す。
 * 読んだそのままの RawCanvas はここから外に出さず、規則を守った形に読み替えた Canvas だけを返す。
 * 書く操作は edit の関数で頼む。コマンドを作るのはここだけで、何を書くかは、書く直前に Yjs から読んだ値で決める。
 * presence で、ほかの人のカーソル・選択・ドラッグを読み、自分のものを配る。
 * 自分の操作は元に戻し、やり直せる。履歴はキャンバスを開いている間だけ持ち、開き直すと消える。
 * キャンバスを替えるときは、呼ぶ側が key で描き直す。前のキャンバスの中身を次のキャンバスの id で書かないため。
 * 置いたカードの情報（catalog）を読み終えるまでは描画を止めるので、呼ぶ側が Suspense で囲む。
 */
export function useCanvas(canvasId: CanvasId) {
  const [opened, setOpened] = useState<{
    doc: Y.Doc;
    history: Y.UndoManager;
    awareness: Awareness;
    raw: RawCanvas;
  } | null>(null);
  const client = useQueryClient();
  // 同期し終えるまではキャンバスを描かないので、ほかの人の状態もそれまで配らない
  const presence = usePresence(opened?.awareness ?? null);
  const canvasHistory = useCanvasHistory(opened?.history ?? null);
  const { canvas, catalog } = useInterpretedCanvas(opened?.raw ?? null);

  useEffect(() => {
    const doc = new Y.Doc();
    const history = createHistory(doc);
    // onChange は同期し終えてから呼ばれるので、そのときには connection が入っている
    const connection = openDocument(canvasId, doc, () => {
      const raw = readRawCanvas(doc);
      const next = { doc, history, awareness: connection.awareness, raw };
      // まだ読んでいないカードが届いたときだけ transition にし、読み終えるまで今の画面を出したままにする。
      // 読み込み中の表示に替えると、ボード全体が消え、見ている場所と選んだものも失うため。
      // 読み終えたカードだけのときは transition にしない。自分の操作は、離したときなどに同時に変える
      // 画面の状態（ドラッグ中の表示など）と同じ描画で出さないと、一瞬、操作の前の位置に戻って見える
      if (cachedCardCatalog(client, cardIdsOf(raw)) === null)
        startTransition(() => setOpened(next));
      else setOpened(next);
    });
    return () => {
      connection.close();
      history.destroy();
      doc.destroy();
    };
  }, [canvasId, client]);

  if (opened === null || canvas === null) return null;
  const { doc, raw } = opened;
  const dispatch = (command: Command): void => {
    // 自動で並べる枠の並びはカードの情報で決まるので、書く直前のドキュメントのカードを全部読み終えてから決める。
    // 届いたばかりでまだ読んでいないカードがあれば、読み終えてから決め直す。待たずにカタログにないカードと
    // みなすと、自動で並べる枠を手で並べた順に切り替えたとき、そのカードを末尾に固めてしまう。
    // 「カードを追加」のパネルから足すカードも読んでおく（cardsAddedBy）
    const latest = readRawCanvas(doc);
    const cardIds = cardsNeeded(latest, command);
    const latestCatalog = cachedCardCatalog(client, cardIds);
    if (latestCatalog === null) {
      // 読めなかったときは書かない。読めなかったことは、同じカードを読む描画の側がエラーの画面に出す
      loadCards(client, cardIds).then(
        () => dispatch(command),
        () => {},
      );
      return;
    }
    updateCanvas(doc, () => decide(latest, latestCatalog, command));
  };
  const draggedByOthers = draggedBy(presence.others);
  // ほかの人がドラッグしているものと編集しているテキスト。domain の判定から外すのはここだけで、
  // React Flow の操作から外すのは useObjectFlowNodes が受け取って行う
  const locked = lockedBy(
    draggedByOthers,
    canvas,
    presence.others.map((o) => o.editing),
  );
  return {
    canvas,
    draggedByOthers,
    locked,
    /**
     * ドラッグしているものを今 point で離したときのキャンバス。書かずに、見せるのだけに使う。
     * 持ってきたカードが枠の上にないときは null。置いてもほかのものの描き方は変わらず、動くたびに描き直さずに済むため。
     */
    dropPreview: (dragged: Dragged, point: Position): Canvas | null => {
      if (dragged.kind === "card" && frameAt(canvas, point, locked) === undefined) return null;
      // 持ってきたカードは、「カードを追加」のパネルが検索の結果を読んだときにキャッシュに入っている
      const needed = cardsNeeded(raw, { kind: "drop", dragged, point, locked });
      return dropPreview(raw, cachedCardCatalog(client, needed) ?? catalog, dragged, point, locked);
    },
    edit: {
      addCard: (print: CardPrint, center: Position) =>
        dispatch({ kind: "add-card", print, center }),
      addFrame: (at: Position, name: string) => dispatch({ kind: "add-frame", at, name }),
      renameFrame: (frame: Frame, name: string) =>
        dispatch({ kind: "rename-frame", id: frame.id, name }),
      recolorFrame: (frame: Frame, color: FrameColor) =>
        dispatch({ kind: "recolor-frame", id: frame.id, color }),
      setFrameColumns: (frame: Frame, columns: number | null) =>
        dispatch({ kind: "set-frame-columns", id: frame.id, columns }),
      sortFrame: (frame: Frame, sort: FrameSort) =>
        dispatch({ kind: "sort-frame", id: frame.id, sort }),
      paste: (objects: readonly RawCanvasObject[], at: Position | null) =>
        dispatch({ kind: "paste", objects, at }),
      move: (moves: readonly Move[]) => dispatch({ kind: "move", moves }),
      drop: (dragged: Dragged, point: Position) =>
        dispatch({ kind: "drop", dragged, point, locked }),
      /** カードではなく id で受ける。カードは書くたびに作り直され、渡すと全部のカードの札が描き直されるため。 */
      changeCount: (id: CanvasObjectId, by: 1 | -1) => dispatch({ kind: "change-count", id, by }),
      flipCard: (id: CanvasObjectId) => dispatch({ kind: "flip-card", id }),
      remove: (objects: readonly CanvasObject[]) => dispatch({ kind: "remove", ids: ids(objects) }),
      /** 消しゴムでなぞった線を消す。ほかの人が触っている線は、なぞるときに外す（DrawingInput）。 */
      erase: (strokeIds: readonly CanvasObjectId[]) => dispatch({ kind: "remove", ids: strokeIds }),
      addStroke: (points: readonly InputPoint[], ink: InkColor, width: number) =>
        dispatch({ kind: "add-stroke", points, ink, width }),
      addText: (id: CanvasObjectId, at: Position, settings: TextSettings) =>
        dispatch({ kind: "add-text", id, at, settings }),
      editText: (texts: readonly Text[], settings: Partial<TextSettings>) =>
        dispatch({ kind: "edit-text", ids: ids(texts), settings }),
    },
    presence,
    history: canvasHistory,
  };
}

const ids = (items: readonly { readonly id: CanvasObjectId }[]) => items.map((i) => i.id);

/**
 * 置いたカードの情報を読み、キャンバスを読み替える。読み込み中は描画を止めるので、呼ぶ側が Suspense で囲む。
 * useCanvas の中で読み替えず hook に分けるのは、React Compiler に、ドキュメントかカタログが変わったときだけ
 * 読み替えさせるため。useCanvas の中に置くと、読み替えた値を受け取る lockedBy と同じ範囲で覚えることになり、
 * ほかの人がドラッグしている間（presence が毎フレーム変わる）、毎フレーム読み替える。hook が返した値は
 * 書き換えられないとみなされるので、範囲が分かれる。
 */
function useInterpretedCanvas(raw: RawCanvas | null) {
  const catalog = useCardCatalog(raw);
  return { canvas: raw === null ? null : interpretCanvas(raw, catalog), catalog };
}

/** useCanvas が、キャンバスを開き終えてから返すもの。 */
export type OpenedCanvas = NonNullable<ReturnType<typeof useCanvas>>;

/** キャンバスに書く操作。useCanvas が返す。 */
export type CanvasEdit = OpenedCanvas["edit"];
