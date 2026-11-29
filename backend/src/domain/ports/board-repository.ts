import type { Board } from "../aggregates/board/entities/board.js";
import type { BoardId } from "../value-objects/board-id.js";

export interface BoardRepository {
  findById(id: BoardId): Promise<Board | null>;
  /**
   * ボードを保存し、版を 1 上げる。version が 0 なら新しいボードとして版 1 で追加する。
   * それ以外は保存済みの版が board.version のときだけ書き換え、違えば OptimisticLockError を投げる。
   */
  save(board: Board): Promise<void>;
  /** 保存済みの版が board.version のときだけ行を消し、違うか行が無ければ OptimisticLockError を投げる。 */
  remove(board: Board): Promise<void>;
}
