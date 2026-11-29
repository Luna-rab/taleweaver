import { asc, count, desc, eq } from "drizzle-orm";
import { z } from "zod";

import type {
  BoardPage,
  BoardQueries,
  BoardView,
  BoardViewReader,
} from "../../../application/queries/board-queries.js";
import type { BoardId } from "../../../domain/value-objects/board-id.js";
import type { Database, Tx } from "../client.js";
import { boardRowSchema } from "../rows/board.js";
import { parseRow, parseRows } from "../rows/corrupt-row.js";
import { boards } from "../schema.js";
import { countRowSchema, readOnly } from "./read-only.js";

const boardViewRowSchema = z
  .object({ board: boardRowSchema, createdAt: z.date(), updatedAt: z.date() })
  .transform(({ board: { id, name }, createdAt, updatedAt }): BoardView => ({
    id,
    name,
    createdAt,
    updatedAt,
  }));

const viewColumns = {
  board: { id: boards.id, version: boards.version, name: boards.name },
  createdAt: boards.createdAt,
  updatedAt: boards.updatedAt,
};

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
        .select(viewColumns)
        .from(boards)
        .orderBy(desc(boards.createdAt), asc(boards.id))
        .limit(limit)
        .offset(offset);
      return { items: parseRows("boards", boardViewRowSchema, rows), total, limit, offset };
    });
  }

  async findBoard(id: BoardId): Promise<BoardView | null> {
    return await readOnly(this.#db, (tx) => findBoard(tx, id));
  }
}

/** 書き込みのトランザクションの中で、保存したボードを読み直す。unit of work が Transaction の boardViews に載せる。 */
export class DrizzleBoardViewReader implements BoardViewReader {
  readonly #tx: Tx;

  constructor(tx: Tx) {
    this.#tx = tx;
  }

  async findBoard(id: BoardId): Promise<BoardView | null> {
    return await findBoard(this.#tx, id);
  }
}

async function findBoard(tx: Tx, id: BoardId): Promise<BoardView | null> {
  const [row] = await tx.select(viewColumns).from(boards).where(eq(boards.id, id));
  return row === undefined ? null : parseRow("boards", boardViewRowSchema, row);
}
