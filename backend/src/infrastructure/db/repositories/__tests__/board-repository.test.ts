import { randomUUIDv7 } from "node:crypto";

import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Board } from "../../../../domain/aggregates/board/entities/board.js";
import { OptimisticLockError } from "../../../../domain/ports/optimistic-lock-error.js";
import { BoardId } from "../../../../domain/value-objects/board-id.js";
import { BoardName } from "../../../../domain/value-objects/board-name.js";
import { CanvasId } from "../../../../domain/value-objects/canvas-id.js";
import { CanvasName } from "../../../../domain/value-objects/canvas-name.js";
import { board } from "../../__tests__/helpers/entities.js";
import { createTestDatabase, type TestDatabase } from "../../__tests__/helpers/test-database.js";
import { CorruptRowError } from "../../rows/corrupt-row.js";
import { boardCanvases } from "../../schema.js";
import { DrizzleUnitOfWork } from "../../unit-of-work.js";

let database: TestDatabase;
let uow: DrizzleUnitOfWork;

beforeAll(async () => {
  database = await createTestDatabase();
  uow = new DrizzleUnitOfWork(database.db);
});

afterAll(async () => {
  await database.drop();
});

const find = (id: BoardId) => uow.run((tx) => tx.boards.findById(id));

/** 版 0 のボードを保存し、版 1 になった状態を返す。 */
async function saved(): Promise<Board> {
  const b = board();
  await uow.run((tx) => tx.boards.save(b));
  return { ...b, version: 1 };
}

describe("DrizzleBoardRepository", () => {
  it("版 0 のボードを版 1 で追加し、id で読める", async () => {
    const b = await saved();
    expect(await find(b.id)).toEqual(b);
  });

  it("無いボードは null を返す", async () => {
    expect(await find(BoardId(randomUUIDv7()))).toBeNull();
  });

  it("名前と updatedAt を state の値に書き換えて版を 1 上げる。createdAt は書き換えない", async () => {
    const b = await saved();
    const renamed = {
      ...b,
      name: BoardName("改名"),
      createdAt: new Date("2000-01-01T00:00:00Z"),
      updatedAt: new Date("2026-11-29T00:00:00Z"),
    };

    await uow.run((tx) => tx.boards.save(renamed));

    expect(await find(b.id)).toEqual({ ...renamed, createdAt: b.createdAt, version: 2 });
  });

  it("読んだときの版と保存済みの版が違えば、書き換えずに OptimisticLockError を投げる", async () => {
    const b = await saved();

    await expect(
      uow.run((tx) => tx.boards.save({ ...b, version: 2, name: BoardName("改名") })),
    ).rejects.toBeInstanceOf(OptimisticLockError);
    expect(await find(b.id)).toEqual(b);
  });

  it("版が合えば行を消す", async () => {
    const b = await saved();

    await uow.run((tx) => tx.boards.remove(b));

    expect(await find(b.id)).toBeNull();
  });

  it("版が違うか、もう消えていれば OptimisticLockError を投げる", async () => {
    const b = await saved();

    await expect(uow.run((tx) => tx.boards.remove({ ...b, version: 2 }))).rejects.toBeInstanceOf(
      OptimisticLockError,
    );
    expect(await find(b.id)).toEqual(b);

    await uow.run((tx) => tx.boards.remove(b));
    await expect(uow.run((tx) => tx.boards.remove(b))).rejects.toBeInstanceOf(OptimisticLockError);
  });

  it("キャンバスを state の並びに書き換え、同じ id のまま並びの順で読める", async () => {
    const b = await saved();
    const [first] = b.canvases;
    const added = { id: CanvasId(randomUUIDv7()), name: CanvasName("サイド") };
    const changed = {
      ...b,
      canvases: [added, { ...first, name: CanvasName("メイン") }] as const,
    };

    await uow.run((tx) => tx.boards.save(changed));

    expect(await find(b.id)).toEqual({ ...changed, version: 2 });
  });

  it("ボードを消すと、キャンバスの行も消える", async () => {
    const b = await saved();

    await uow.run((tx) => tx.boards.remove(b));

    const rows = await database.db
      .select()
      .from(boardCanvases)
      .where(eq(boardCanvases.boardId, b.id));
    expect(rows).toEqual([]);
  });

  it("キャンバスが 1 つもない行を読むと CorruptRowError を投げる", async () => {
    const b = await saved();
    await database.db.delete(boardCanvases).where(eq(boardCanvases.boardId, b.id));

    await expect(find(b.id)).rejects.toBeInstanceOf(CorruptRowError);
  });

  it("規則に合わない名前（空）の行を読むと CorruptRowError を投げる", async () => {
    const b = await saved();
    await database.db.execute(sql`UPDATE boards SET name = '' WHERE id = ${b.id}`);

    await expect(find(b.id)).rejects.toBeInstanceOf(CorruptRowError);
  });
});
