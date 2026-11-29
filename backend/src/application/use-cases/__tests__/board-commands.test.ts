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

const AT = new Date("2026-11-29T00:00:00Z");

/** query が読む形。時刻は DB が決めるので、ここでは固定する。 */
const view = (b: { id: BoardId; name: string }) => ({
  id: b.id,
  name: b.name,
  createdAt: AT,
  updatedAt: AT,
});

/**
 * メモリ上のボードを持つ unit of work。save と remove は repository と同じく版を比べる。
 * viewsLost を true にすると、書いた後に読み直しても見つからないことにする。
 */
function setup(beforeWrite: BeforeWrite = () => {}, viewsLost = false) {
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
    boardViews: {
      findBoard: async (id) => {
        const b = boards.get(id);
        return b === undefined || viewsLost ? null : view(b);
      },
    },
    jobs: { enqueue: async () => {} },
  } as Pick<Transaction, "boards" | "boardViews" | "jobs"> as Transaction;
  const unitOfWork: UnitOfWork = { run: (work) => work(tx) };
  const logger: Logger = { info: vi.fn(), warn: () => {}, error: () => {} };
  const generated: BoardId[] = [];
  const newBoardId = () => {
    const id = BoardId(randomUUID());
    generated.push(id);
    return id;
  };
  const commands = boardCommands({ unitOfWork, ids: { newBoardId }, logger });
  /** ボードを作り、id を返す。 */
  const create = async (name = "デッキ案") => {
    const result = await commands.create(name);
    if (result.kind !== "created") throw new Error(`作れなかった: ${result.kind}`);
    return result.board.id;
  };
  return { boards, commands, create, logger, generated };
}

const MISSING = BoardId(randomUUID());

describe("create", () => {
  it("IdGenerator が振った id でボードを保存し、保存したボードを返し、BoardCreated をログに出す", async () => {
    const { boards, commands, logger, generated } = setup();

    const result = await commands.create(" デッキ案 ");

    const [id] = generated;
    expect(result).toEqual({ kind: "created", board: view({ id: id!, name: "デッキ案" }) });
    expect(boards.get(id!)).toEqual({ id, version: 1, name: "デッキ案" });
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
  it("名前を変えて保存し、変えた後のボードを返す", async () => {
    const { boards, commands, create } = setup();
    const id = await create();

    expect(await commands.rename(id, "改名")).toEqual({
      kind: "renamed",
      board: view({ id, name: "改名" }),
    });
    expect(boards.get(id)).toEqual({ id, version: 2, name: "改名" });
  });

  it("同じ名前なら保存せず、今のボードを返す", async () => {
    const { boards, commands, create } = setup();
    const id = await create();

    expect(await commands.rename(id, "デッキ案")).toEqual({
      kind: "renamed",
      board: view({ id, name: "デッキ案" }),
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
  let writes = 0;
  const ctx = setup((b) => {
    writes += 1;
    if (writes === 2) ctx.boards.set(b.id, { ...b, version: b.version + 1 });
  });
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

it("書いた後に同じトランザクションで読み直せなければ、手順の誤りとして例外を投げる", async () => {
  const { commands } = setup(() => {}, true);

  await expect(commands.create("デッキ案")).rejects.toThrow("同じトランザクションで読めない");
});
