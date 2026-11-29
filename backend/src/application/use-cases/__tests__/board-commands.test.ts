import { randomUUID } from "node:crypto";

import { describe, expect, it, vi } from "vitest";

import type { Board } from "../../../domain/aggregates/board/entities/board.js";
import { OptimisticLockError } from "../../../domain/ports/optimistic-lock-error.js";
import { BoardId } from "../../../domain/value-objects/board-id.js";
import type { Logger } from "../../ports/logger.js";
import type { Transaction, UnitOfWork } from "../../ports/unit-of-work.js";
import { boardCommands } from "../board-commands.js";

/** 保存の直前に呼ぶ。例外を投げると、repository がその例外を投げたことになる。 */
type BeforeWrite = (board: Board) => void;

// now は 1 回目（作るとき）に CREATED_AT、2 回目から（名前を変えるとき）は RENAMED_AT を返す。
const CREATED_AT = new Date("2026-11-01T00:00:00Z");
const RENAMED_AT = new Date("2026-11-29T00:00:00Z");

/** メモリ上のボードを持つ unit of work。save と remove は repository と同じく版を比べる。 */
function setup(beforeWrite: BeforeWrite = () => {}) {
  const boards = new Map<string, Board>();
  const check = (b: Board) => {
    beforeWrite(b);
    if (b.version !== (boards.get(b.id)?.version ?? 0)) {
      throw new OptimisticLockError("ボード", b.id, b.version);
    }
  };
  const tx = {
    boards: {
      findById: async (id) => boards.get(id) ?? null,
      save: async (b) => {
        check(b);
        boards.set(b.id, { ...b, version: b.version + 1 });
      },
      remove: async (b) => {
        check(b);
        boards.delete(b.id);
      },
    },
    jobs: { enqueue: async () => {} },
  } as Pick<Transaction, "boards" | "jobs"> as Transaction;
  const unitOfWork: UnitOfWork = { run: (work) => work(tx) };
  const logger: Logger = { info: vi.fn(), warn: () => {}, error: () => {} };
  const newBoardId = vi.fn(() => BoardId(randomUUID()));
  const now = vi.fn<() => Date>().mockReturnValueOnce(CREATED_AT).mockReturnValue(RENAMED_AT);
  const commands = boardCommands({ unitOfWork, ids: { newBoardId }, logger, now });
  /** ボードを作り、id を返す。 */
  const create = async (name = "デッキ案") => {
    const result = await commands.create(name);
    if (result.kind !== "created") throw new Error(`作れなかった: ${result.kind}`);
    return result.board.id;
  };
  return { boards, commands, create, logger, newBoardId };
}

const MISSING = BoardId(randomUUID());

describe("create", () => {
  it("IdGenerator の id と now の時刻でボードを保存し、保存した state を view にして返し、BoardCreated をログに出す", async () => {
    const { boards, commands, logger, newBoardId } = setup();

    const result = await commands.create(" デッキ案 ");

    const id = newBoardId.mock.results[0]!.value as BoardId;
    const times = { createdAt: CREATED_AT, updatedAt: CREATED_AT };
    expect(result).toEqual({ kind: "created", board: { id, name: "デッキ案", ...times } });
    expect(boards.get(id)).toEqual({ id, version: 1, name: "デッキ案", ...times });
    expect(logger.info).toHaveBeenCalledWith("イベント", {
      aggregate: { type: "board", id },
      event: { type: "BoardCreated", boardId: id },
    });
  });

  it("名前が規則に合わなければ rejected を返し、保存しない", async () => {
    const { boards, commands } = setup();

    expect(await commands.create("")).toEqual({ kind: "rejected", reason: expect.any(String) });
    expect(boards.size).toBe(0);
  });
});

describe("rename", () => {
  it("名前と updatedAt を変えて保存し、変えた後のボードを返す", async () => {
    const { boards, commands, create } = setup();
    const id = await create();

    const board = { id, name: "改名", createdAt: CREATED_AT, updatedAt: RENAMED_AT };
    expect(await commands.rename(id, "改名")).toEqual({ kind: "renamed", board });
    expect(boards.get(id)).toEqual({ ...board, version: 2 });
  });

  it("同じ名前なら保存せず、今のボードを返す", async () => {
    const { boards, commands, create } = setup();
    const id = await create();

    expect(await commands.rename(id, "デッキ案")).toEqual({
      kind: "renamed",
      board: { id, name: "デッキ案", createdAt: CREATED_AT, updatedAt: CREATED_AT },
    });
    expect(boards.get(id)?.version).toBe(1);
  });

  it("規則に合わない名前なら rejected を返し、保存しない", async () => {
    const { boards, commands, create } = setup();
    const id = await create();

    expect(await commands.rename(id, " ")).toEqual({
      kind: "rejected",
      reason: expect.any(String),
    });
    expect(boards.get(id)?.name).toBe("デッキ案");
  });

  it("無いボードなら notFound を返す", async () => {
    const { commands } = setup();

    expect(await commands.rename(MISSING, "改名")).toEqual({ kind: "notFound" });
  });
});

describe("remove", () => {
  it("ボードを消す", async () => {
    const { boards, commands, create } = setup();
    const id = await create();

    expect(await commands.remove(id)).toEqual({ kind: "deleted" });
    expect(boards.has(id)).toBe(false);
  });

  it("無いボードなら notFound を返す", async () => {
    const { commands } = setup();

    expect(await commands.remove(MISSING)).toEqual({ kind: "notFound" });
  });
});

/** 2 回目の書き込み（作った後の最初の rename か remove）の直前に、ほかの要求が名前を変えたことにする。 */
function racing() {
  const beforeWrite = vi.fn((b: Board) => {
    if (beforeWrite.mock.calls.length === 2) ctx.boards.set(b.id, { ...b, version: b.version + 1 });
  });
  const ctx = setup(beforeWrite);
  return ctx;
}

describe("読んだ後にほかの要求が同じボードを書いたとき", () => {
  it("rename は conflicted を返す", async () => {
    const { commands, create } = racing();
    const id = await create();

    expect(await commands.rename(id, "改名")).toEqual({ kind: "conflicted" });
  });

  it("remove は conflicted を返し、消さない", async () => {
    const { boards, commands, create } = racing();
    const id = await create();

    expect(await commands.remove(id)).toEqual({ kind: "conflicted" });
    expect(boards.has(id)).toBe(true);
  });

  it("版の不一致でない例外は、そのまま投げる", async () => {
    const { commands, create } = setup((b) => {
      if (b.version > 0) throw new Error("DB の障害");
    });
    const id = await create();

    await expect(commands.rename(id, "改名")).rejects.toThrow("DB の障害");
  });
});
