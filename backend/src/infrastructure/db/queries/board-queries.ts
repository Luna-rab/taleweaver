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

const countRowSchema = z.object({ total: z.number().int().nonnegative() });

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

  async listBoards(page: { limit: number; offset: number }): Promise<BoardPage> {
    return await this.#read(async (tx) => await listBoards(tx, page));
  }

  async findBoard(id: BoardId): Promise<BoardView | null> {
    return await this.#read(async (tx) => await findBoard(tx, id));
  }

  async #read<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
    return await this.#db.transaction(work, {
      isolationLevel: "repeatable read",
      accessMode: "read only",
    });
  }
}

/** 書き込みのトランザクションの中で、保存したボードを読み直す。unit of work が Transaction に載せる。 */
export class DrizzleBoardViewReader implements BoardViewReader {
  readonly #tx: Tx;

  constructor(tx: Tx) {
    this.#tx = tx;
  }

  async findBoard(id: BoardId): Promise<BoardView | null> {
    return await findBoard(this.#tx, id);
  }
}

async function listBoards(
  tx: Tx,
  { limit, offset }: { limit: number; offset: number },
): Promise<BoardPage> {
  const [countRow] = await tx.select({ total: count() }).from(boards);
  const { total } = parseRow("boards", countRowSchema, countRow);
  const rows = await tx
    .select(viewColumns)
    .from(boards)
    .orderBy(desc(boards.createdAt), asc(boards.id))
    .limit(limit)
    .offset(offset);
  return { items: parseRows("boards", boardViewRowSchema, rows), total, limit, offset };
}

async function findBoard(tx: Tx, id: BoardId): Promise<BoardView | null> {
  const [row] = await tx.select(viewColumns).from(boards).where(eq(boards.id, id));
  return row === undefined ? null : parseRow("boards", boardViewRowSchema, row);
}
