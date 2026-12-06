import { randomUUIDv7 } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Board } from "../../../../domain/aggregates/board/entities/board.js";
import { BoardId } from "../../../../domain/value-objects/board-id.js";
import { BoardName } from "../../../../domain/value-objects/board-name.js";
import { CanvasId } from "../../../../domain/value-objects/canvas-id.js";
import { CanvasName } from "../../../../domain/value-objects/canvas-name.js";
import { board } from "../../__tests__/helpers/entities.js";
import { createTestDatabase, type TestDatabase } from "../../__tests__/helpers/test-database.js";
import { DrizzleUnitOfWork } from "../../unit-of-work.js";
import { DrizzleBoardQueries } from "../board-queries.js";

let database: TestDatabase;
let queries: DrizzleBoardQueries;
let older: Board;
let newer: Board;
let tied: Board;

beforeAll(async () => {
  database = await createTestDatabase();
  queries = new DrizzleBoardQueries(database.db);
  const uow = new DrizzleUnitOfWork(database.db);
  older = board({
    name: BoardName("先に作った"),
    // id の順と並びの順を逆にし、id ではなく並びの順で返すことを確かめる。
    canvases: [
      { id: CanvasId("019a4000-0000-7000-8000-0000000000c2"), name: CanvasName("メイン") },
      { id: CanvasId("019a4000-0000-7000-8000-0000000000c1"), name: CanvasName("サイド") },
    ],
    createdAt: new Date("2026-11-01T00:00:00Z"),
    updatedAt: new Date("2026-11-20T00:00:00Z"),
  });
  newer = board({
    id: BoardId("019a4000-0000-7000-8000-000000000001"),
    name: BoardName("後に作った"),
    createdAt: new Date("2026-11-02T00:00:00Z"),
    updatedAt: new Date("2026-11-02T00:00:00Z"),
  });
  // newer と同じ時刻に作り、id は newer より大きい。
  tied = board({
    createdAt: newer.createdAt,
    updatedAt: newer.updatedAt,
    id: BoardId("019a4000-0000-7000-8000-000000000002"),
    name: BoardName("同じ時刻に作った"),
  });
  for (const b of [older, newer, tied]) await uow.run((tx) => tx.boards.save(b));
});

afterAll(async () => {
  await database.drop();
});

const view = ({ id, name, canvases, createdAt, updatedAt }: Board) => ({
  id,
  name,
  canvases,
  createdAt,
  updatedAt,
});

describe("DrizzleBoardQueries", () => {
  it("listBoards は作った時刻の新しい順（同じ時刻なら後に振った id が先）に 1 ページ分と総数を返し、ボードごとにキャンバスを並びの順で返す", async () => {
    expect(await queries.listBoards({ limit: 50, offset: 0 })).toEqual({
      items: [view(tied), view(newer), view(older)],
      total: 3,
      limit: 50,
      offset: 0,
    });
    expect((await queries.listBoards({ limit: 1, offset: 2 })).items).toEqual([view(older)]);
  });

  it("findBoard は id のボードを、保存した時刻とキャンバスの並びのまま返し、無ければ null を返す", async () => {
    expect(await queries.findBoard(older.id)).toEqual(view(older));
    expect(await queries.findBoard(BoardId(randomUUIDv7()))).toBeNull();
  });
});
