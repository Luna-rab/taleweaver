import { asc, count, desc, eq, inArray } from "drizzle-orm";

import {
  type BoardPage,
  type BoardQueries,
  type BoardView,
  toBoardView,
} from "../../../application/queries/board-queries.js";
import type { BoardId } from "../../../domain/value-objects/board-id.js";
import type { Database } from "../client.js";
import { parseBoards } from "../rows/board.js";
import { parseRow } from "../rows/corrupt-row.js";
import { boardCanvases, boards } from "../schema.js";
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
        .orderBy(desc(boards.createdAt), desc(boards.id))
        .limit(limit)
        .offset(offset);
      // ページのボードのキャンバスを 1 回で読む。ボードごとに読むと、問い合わせがページの件数だけ増える。
      const canvasRows =
        rows.length === 0
          ? []
          : await tx
              .select()
              .from(boardCanvases)
              .where(
                inArray(
                  boardCanvases.boardId,
                  rows.map((r) => r.id),
                ),
              )
              .orderBy(asc(boardCanvases.position));
      return { items: parseBoards(rows, canvasRows).map(toBoardView), total, limit, offset };
    });
  }

  async findBoard(id: BoardId): Promise<BoardView | null> {
    return await readOnly(this.#db, async (tx) => {
      const rows = await tx.select().from(boards).where(eq(boards.id, id));
      if (rows.length === 0) return null;
      const canvasRows = await tx
        .select()
        .from(boardCanvases)
        .where(eq(boardCanvases.boardId, id))
        .orderBy(asc(boardCanvases.position));
      return parseBoards(rows, canvasRows).map(toBoardView)[0] ?? null;
    });
  }
}
