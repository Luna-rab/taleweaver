import { asc, count, desc, eq } from "drizzle-orm";

import {
  type BoardPage,
  type BoardQueries,
  type BoardView,
  toBoardView,
} from "../../../application/queries/board-queries.js";
import type { BoardId } from "../../../domain/value-objects/board-id.js";
import type { Database } from "../client.js";
import { boardRowSchema } from "../rows/board.js";
import { parseRow, parseRows } from "../rows/corrupt-row.js";
import { boards } from "../schema.js";
import { countRowSchema, readOnly } from "./read-only.js";

/** 読み取り専用のトランザクションでボードを読む。 */
export class DrizzleBoardQueries implements BoardQueries {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  async listBoards({ limit, offset }: { limit: number; offset: number }): Promise<BoardPage> {
    return await readOnly(this.#db, async (tx) => {
      const [countRow] = await tx.select({ total: count() }).from(boards);
      const { total } = parseRow("boards", countRowSchema, countRow);
      const rows = await tx
        .select()
        .from(boards)
        .orderBy(desc(boards.createdAt), asc(boards.id))
        .limit(limit)
        .offset(offset);
      return {
        items: parseRows("boards", boardRowSchema, rows).map(toBoardView),
        total,
        limit,
        offset,
      };
    });
  }

  async findBoard(id: BoardId): Promise<BoardView | null> {
    const [row] = await this.#db.select().from(boards).where(eq(boards.id, id));
    return row === undefined ? null : toBoardView(parseRow("boards", boardRowSchema, row));
  }
}
