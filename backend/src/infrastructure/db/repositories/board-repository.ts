import { and, asc, eq, sql } from "drizzle-orm";

import type { Board } from "../../../domain/aggregates/board/entities/board.js";
import type { BoardRepository } from "../../../domain/ports/board-repository.js";
import { OptimisticLockError } from "../../../domain/ports/optimistic-lock-error.js";
import type { BoardId } from "../../../domain/value-objects/board-id.js";
import type { Tx } from "../client.js";
import { parseBoards } from "../rows/board.js";
import { boardCanvases, boards } from "../schema.js";

export class DrizzleBoardRepository implements BoardRepository {
  readonly #tx: Tx;

  constructor(tx: Tx) {
    this.#tx = tx;
  }

  async findById(id: BoardId): Promise<Board | null> {
    const rows = await this.#tx.select().from(boards).where(eq(boards.id, id));
    if (rows.length === 0) return null;
    const canvasRows = await this.#tx
      .select()
      .from(boardCanvases)
      .where(eq(boardCanvases.boardId, id))
      .orderBy(asc(boardCanvases.position));
    return parseBoards(rows, canvasRows)[0] ?? null;
  }

  async save(board: Board): Promise<void> {
    const values = { name: board.name, updatedAt: board.updatedAt };
    if (board.version === 0) {
      await this.#tx
        .insert(boards)
        .values({ id: board.id, version: 1, createdAt: board.createdAt, ...values });
    } else {
      const updated = await this.#tx
        .update(boards)
        .set({ ...values, version: sql`${boards.version} + 1` })
        .where(this.#sameVersion(board))
        .returning({ id: boards.id });
      if (updated.length === 0) throw new OptimisticLockError("ボード", board.id, board.version);
    }
    await this.#replaceCanvases(board);
  }

  /** キャンバスの行は外部キーの cascade で一緒に消える。 */
  async remove(board: Board): Promise<void> {
    const deleted = await this.#tx
      .delete(boards)
      .where(this.#sameVersion(board))
      .returning({ id: boards.id });
    if (deleted.length === 0) throw new OptimisticLockError("ボード", board.id, board.version);
  }

  /** 版を比べて書いた後に呼ぶ。版が合わなかった要求は、ここに来る前に例外で止まる。 */
  async #replaceCanvases(board: Board): Promise<void> {
    await this.#tx.delete(boardCanvases).where(eq(boardCanvases.boardId, board.id));
    await this.#tx.insert(boardCanvases).values(
      board.canvases.map((c, position) => ({
        id: c.id,
        boardId: board.id,
        position,
        name: c.name,
      })),
    );
  }

  #sameVersion(board: Board) {
    return and(eq(boards.id, board.id), eq(boards.version, board.version));
  }
}
