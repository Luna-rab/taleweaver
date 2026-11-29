import { randomUUIDv7 } from "node:crypto";

import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Board } from "../../../../domain/aggregates/board/entities/board.js";
import { OptimisticLockError } from "../../../../domain/ports/optimistic-lock-error.js";
import { BoardId } from "../../../../domain/value-objects/board-id.js";
import { BoardName } from "../../../../domain/value-objects/board-name.js";
import { createTestDatabase, type TestDatabase } from "../../__tests__/helpers/test-database.js";
import { CorruptRowError } from "../../rows/corrupt-row.js";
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

function board(overrides: Partial<Board> = {}): Board {
  return { id: BoardId(randomUUIDv7()), version: 0, name: BoardName("デッキ案"), ...overrides };
}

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

  it("名前を書き換えて版を 1 上げ、updated_at を進める", async () => {
    const b = await saved();
    const renamed = { ...b, name: BoardName("改名") };

    await uow.run((tx) => tx.boards.save(renamed));

    expect(await find(b.id)).toEqual({ ...renamed, version: 2 });
    const { rows } = await database.db.execute<{ moved: boolean }>(
      sql`SELECT updated_at > created_at AS moved FROM boards WHERE id = ${b.id}`,
    );
    expect(rows[0]?.moved).toBe(true);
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

  it("規則に合わない名前（空）の行を読むと CorruptRowError を投げる", async () => {
    const b = await saved();
    await database.db.execute(sql`UPDATE boards SET name = '' WHERE id = ${b.id}`);

    await expect(find(b.id)).rejects.toBeInstanceOf(CorruptRowError);
  });
});
