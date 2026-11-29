import { randomUUIDv7 } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Board } from "../../../../domain/aggregates/board/entities/board.js";
import { BoardId } from "../../../../domain/value-objects/board-id.js";
import { BoardName } from "../../../../domain/value-objects/board-name.js";
import { createTestDatabase, type TestDatabase } from "../../__tests__/helpers/test-database.js";
import { DrizzleUnitOfWork } from "../../unit-of-work.js";
import { DrizzleBoardQueries } from "../board-queries.js";

let database: TestDatabase;
let queries: DrizzleBoardQueries;
let older: Board;
let newer: Board;

beforeAll(async () => {
  database = await createTestDatabase();
  queries = new DrizzleBoardQueries(database.db);
  const uow = new DrizzleUnitOfWork(database.db);
  // 別々のトランザクションで足すので、created_at は older の方が前になる。
  older = { id: BoardId(randomUUIDv7()), version: 0, name: BoardName("先に作った") };
  newer = { id: BoardId(randomUUIDv7()), version: 0, name: BoardName("後に作った") };
  await uow.run((tx) => tx.boards.save(older));
  await uow.run((tx) => tx.boards.save(newer));
});

afterAll(async () => {
  await database.drop();
});

const view = (b: Board) => ({
  id: b.id,
  name: b.name,
  createdAt: expect.any(Date),
  updatedAt: expect.any(Date),
});

describe("DrizzleBoardQueries", () => {
  it("listBoards は作った時刻の新しい順に 1 ページ分と総数を返す", async () => {
    expect(await queries.listBoards({ limit: 50, offset: 0 })).toEqual({
      items: [view(newer), view(older)],
      total: 2,
      limit: 50,
      offset: 0,
    });
    expect((await queries.listBoards({ limit: 1, offset: 1 })).items).toEqual([view(older)]);
  });

  it("findBoard は id のボードを返し、無ければ null を返す", async () => {
    expect(await queries.findBoard(older.id)).toEqual(view(older));
    expect(await queries.findBoard(BoardId(randomUUIDv7()))).toBeNull();
  });

  it("unit of work の boardViews は、同じトランザクションでまだコミットしていないボードを読める", async () => {
    const uow = new DrizzleUnitOfWork(database.db);
    const draft: Board = { id: BoardId(randomUUIDv7()), version: 0, name: BoardName("書き途中") };

    const read = await uow.run(async (tx) => {
      await tx.boards.save(draft);
      return await tx.boardViews.findBoard(draft.id);
    });

    expect(read).toEqual(view(draft));
  });
});
