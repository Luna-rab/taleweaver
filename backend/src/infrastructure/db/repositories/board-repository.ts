import { and, eq, sql } from "drizzle-orm";

import type { Board } from "../../../domain/aggregates/board/entities/board.js";
import type { BoardRepository } from "../../../domain/ports/board-repository.js";
import { OptimisticLockError } from "../../../domain/ports/optimistic-lock-error.js";
import type { BoardId } from "../../../domain/value-objects/board-id.js";
import type { Tx } from "../client.js";
import { boardRowSchema } from "../rows/board.js";
import { parseRow } from "../rows/corrupt-row.js";
import { boards } from "../schema.js";

export class DrizzleBoardRepository implements BoardRepository {
  readonly #tx: Tx;

  constructor(tx: Tx) {
    this.#tx = tx;
  }

  async findById(id: BoardId): Promise<Board | null> {
    const [row] = await this.#tx
      .select({ id: boards.id, version: boards.version, name: boards.name })
      .from(boards)
      .where(eq(boards.id, id));
    return row === undefined ? null : parseRow("boards", boardRowSchema, row);
  }

  async save(board: Board): Promise<void> {
    if (board.version === 0) {
      await this.#tx.insert(boards).values({ id: board.id, version: 1, name: board.name });
      return;
    }
    const updated = await this.#tx
      .update(boards)
      .set({ name: board.name, version: sql`${boards.version} + 1`, updatedAt: sql`now()` })
      .where(this.#sameVersion(board))
      .returning({ id: boards.id });
    if (updated.length === 0) throw new OptimisticLockError("ボード", board.id, board.version);
  }

  async remove(board: Board): Promise<void> {
    const deleted = await this.#tx
      .delete(boards)
      .where(this.#sameVersion(board))
      .returning({ id: boards.id });
    if (deleted.length === 0) throw new OptimisticLockError("ボード", board.id, board.version);
  }

  #sameVersion(board: Board) {
    return and(eq(boards.id, board.id), eq(boards.version, board.version));
  }
}
