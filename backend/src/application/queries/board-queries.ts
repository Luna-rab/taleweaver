import type { Board } from "../../domain/aggregates/board/entities/board.js";
import type { BoardId } from "../../domain/value-objects/board-id.js";
import type { BoardName } from "../../domain/value-objects/board-name.js";
import type { CanvasId } from "../../domain/value-objects/canvas-id.js";
import type { CanvasName } from "../../domain/value-objects/canvas-name.js";

export type CanvasView = {
  /** collab のドキュメントの名前。 */
  readonly id: CanvasId;
  readonly name: CanvasName;
};

export type BoardView = {
  readonly id: BoardId;
  readonly name: BoardName;
  /** 画面に並べる順。必ず 1 つ以上ある。 */
  readonly canvases: readonly CanvasView[];
  readonly createdAt: Date;
  /** 名前を変えた時刻。キャンバスの追加や並べ替え、中身の編集では進まない。 */
  readonly updatedAt: Date;
};

export type BoardPage = {
  readonly items: readonly BoardView[];
  readonly total: number;
  readonly limit: number;
  readonly offset: number;
};

export interface BoardQueries {
  /**
   * ボードを作った時刻の新しい順に並べて 1 ページ分返す。同じ時刻なら id の大きい順にし、ページをまたいでも順が変わらないようにする。
   * 時刻も UUID v7 もミリ秒までなので、同じ時刻のボードのどちらを先に作ったかは id から分からない。
   */
  listBoards(page: { readonly limit: number; readonly offset: number }): Promise<BoardPage>;
  findBoard(id: BoardId): Promise<BoardView | null>;
}

/** 集約の状態を API が返す形にする。読む API と、書いた後に返す API が同じ形を返すよう、どちらもこれを通す。 */
export function toBoardView({ id, name, canvases, createdAt, updatedAt }: Board): BoardView {
  return {
    id,
    name,
    canvases: canvases.map((c) => ({ id: c.id, name: c.name })),
    createdAt,
    updatedAt,
  };
}
