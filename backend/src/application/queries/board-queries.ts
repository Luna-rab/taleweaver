import type { Board } from "../../domain/aggregates/board/entities/board.js";
import type { BoardId } from "../../domain/value-objects/board-id.js";
import type { BoardName } from "../../domain/value-objects/board-name.js";

export type BoardView = {
  readonly id: BoardId;
  readonly name: BoardName;
  readonly createdAt: Date;
  /** 名前を変えた時刻。中身の編集は collab が持つので、中身を変えても進まない。 */
  readonly updatedAt: Date;
};

export type BoardPage = {
  readonly items: readonly BoardView[];
  readonly total: number;
  readonly limit: number;
  readonly offset: number;
};

export interface BoardQueries {
  /** ボードを作った時刻の新しい順（同じ時刻は id の順）に並べて 1 ページ分返す。 */
  listBoards(page: { readonly limit: number; readonly offset: number }): Promise<BoardPage>;
  findBoard(id: BoardId): Promise<BoardView | null>;
}

/** 集約の状態を API が返す形にする。読む API と、書いた後に返す API が同じ形を返すよう、どちらもこれを通す。 */
export function toBoardView({ id, name, createdAt, updatedAt }: Board): BoardView {
  return { id, name, createdAt, updatedAt };
}
