import { randomUUID } from "node:crypto";

import { describe, expect, it, vi } from "vitest";

import type { Board } from "../../../domain/aggregates/board/entities/board.js";
import { OptimisticLockError } from "../../../domain/ports/optimistic-lock-error.js";
import { BoardId } from "../../../domain/value-objects/board-id.js";
import { CanvasId } from "../../../domain/value-objects/canvas-id.js";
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
  const newCanvasId = vi.fn(() => CanvasId(randomUUID()));
  const now = vi.fn<() => Date>().mockReturnValueOnce(CREATED_AT).mockReturnValue(RENAMED_AT);
  const commands = boardCommands({ unitOfWork, ids: { newBoardId, newCanvasId }, logger, now });
  /** ボードを作り、id を返す。 */
  const create = async (name = "デッキ案") => {
    const result = await commands.create(name);
    if (result.kind !== "created") throw new Error(`作れなかった: ${result.kind}`);
    return result.board.id;
  };
  /** 保存済みのボードのキャンバス。 */
  const canvasesOf = (id: BoardId) => boards.get(id)!.canvases;
  return { boards, canvasesOf, commands, create, logger, newBoardId, newCanvasId };
}

const MISSING = BoardId(randomUUID());

describe("create", () => {
  it("IdGenerator の id と now の時刻でボードを保存し、保存した state を view にして返し、BoardCreated をログに出す", async () => {
    const { boards, commands, logger, newBoardId, newCanvasId } = setup();

    const result = await commands.create(" デッキ案 ");

    const id = newBoardId.mock.results[0]!.value as BoardId;
    const canvases = [{ id: newCanvasId.mock.results[0]!.value as CanvasId, name: "キャンバス" }];
    const times = { createdAt: CREATED_AT, updatedAt: CREATED_AT };
    expect(result).toEqual({
      kind: "created",
      board: { id, name: "デッキ案", canvases, ...times },
    });
    expect(boards.get(id)).toEqual({ id, version: 1, name: "デッキ案", canvases, ...times });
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
    const { boards, canvasesOf, commands, create } = setup();
    const id = await create();
    const canvases = canvasesOf(id);

    const board = { id, name: "改名", canvases, createdAt: CREATED_AT, updatedAt: RENAMED_AT };
    expect(await commands.rename(id, "改名")).toEqual({ kind: "renamed", board });
    expect(boards.get(id)).toEqual({ ...board, version: 2 });
  });

  it("同じ名前なら保存せず、今のボードを返す", async () => {
    const { boards, canvasesOf, commands, create } = setup();
    const id = await create();

    expect(await commands.rename(id, "デッキ案")).toEqual({
      kind: "renamed",
      board: {
        id,
        name: "デッキ案",
        canvases: canvasesOf(id),
        createdAt: CREATED_AT,
        updatedAt: CREATED_AT,
      },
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

describe("addCanvas", () => {
  it("キャンバスを末尾に足して保存し、足した後のボードと足したキャンバスの id を返す", async () => {
    const { boards, canvasesOf, commands, create, newCanvasId } = setup();
    const id = await create();
    const [first] = canvasesOf(id);

    const result = await commands.addCanvas(id);

    const added = newCanvasId.mock.results[1]!.value as CanvasId;
    expect(result).toEqual({
      kind: "added",
      board: expect.objectContaining({ canvases: [first, { id: added, name: "キャンバス" }] }),
      canvasId: added,
    });
    expect(boards.get(id)?.canvases).toEqual([first, { id: added, name: "キャンバス" }]);
    expect(boards.get(id)?.version).toBe(2);
  });

  it("無いボードなら notFound を返す", async () => {
    const { commands } = setup();

    expect(await commands.addCanvas(MISSING)).toEqual({ kind: "notFound" });
  });
});

describe("duplicateCanvas", () => {
  it("写しを写し元の後ろに足して保存し、写しの id を返す", async () => {
    const { canvasesOf, commands, create, newCanvasId } = setup();
    const id = await create();
    const [first] = canvasesOf(id);

    const result = await commands.duplicateCanvas(id, first.id);

    const copy = newCanvasId.mock.results[1]!.value as CanvasId;
    expect(result).toMatchObject({ kind: "added", canvasId: copy });
    expect(canvasesOf(id)).toEqual([first, { id: copy, name: "キャンバス のコピー" }]);
  });
});

/** キャンバスを 2 つ持つボードを作り、id とキャンバスを返す。 */
async function withTwo(ctx: ReturnType<typeof setup>) {
  const id = await ctx.create();
  await ctx.commands.addCanvas(id);
  const [first, second] = ctx.canvasesOf(id);
  return { id, first, second: second! };
}

describe("renameCanvas・moveCanvas・removeCanvas", () => {
  it("名前を変えて保存し、変えた後のボードを返す", async () => {
    const ctx = setup();
    const { id, first, second } = await withTwo(ctx);

    expect(await ctx.commands.renameCanvas(id, second.id, "サイド")).toEqual({
      kind: "changed",
      board: expect.objectContaining({ canvases: [first, { ...second, name: "サイド" }] }),
    });
    expect(ctx.canvasesOf(id)).toEqual([first, { ...second, name: "サイド" }]);
  });

  it("並べ替えて保存する", async () => {
    const ctx = setup();
    const { id, first, second } = await withTwo(ctx);

    expect(await ctx.commands.moveCanvas(id, second.id, 0)).toMatchObject({ kind: "changed" });
    expect(ctx.canvasesOf(id)).toEqual([second, first]);
  });

  it("削除して保存する", async () => {
    const ctx = setup();
    const { id, first, second } = await withTwo(ctx);

    expect(await ctx.commands.removeCanvas(id, first.id)).toMatchObject({ kind: "changed" });
    expect(ctx.canvasesOf(id)).toEqual([second]);
  });

  it("最後の 1 つを削除しようとすると rejected を返し、保存しない", async () => {
    const { boards, canvasesOf, commands, create } = setup();
    const id = await create();
    const [only] = canvasesOf(id);

    expect(await commands.removeCanvas(id, only.id)).toEqual({
      kind: "rejected",
      reason: expect.any(String),
    });
    expect(boards.get(id)?.version).toBe(1);
  });

  it("無いボードなら notFound を返す", async () => {
    const { commands } = setup();
    const canvasId = CanvasId(randomUUID());

    expect(await commands.renameCanvas(MISSING, canvasId, "名前")).toEqual({ kind: "notFound" });
    expect(await commands.moveCanvas(MISSING, canvasId, 0)).toEqual({ kind: "notFound" });
    expect(await commands.removeCanvas(MISSING, canvasId)).toEqual({ kind: "notFound" });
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

  it("キャンバスを足す操作は conflicted を返す", async () => {
    const { commands, create } = racing();
    const id = await create();

    expect(await commands.addCanvas(id)).toEqual({ kind: "conflicted" });
  });

  it("キャンバスを変える操作は conflicted を返す", async () => {
    const { canvasesOf, commands, create } = racing();
    const id = await create();

    expect(await commands.renameCanvas(id, canvasesOf(id)[0].id, "改名")).toEqual({
      kind: "conflicted",
    });
  });

  it("版の不一致でない例外は、そのまま投げる", async () => {
    const { commands, create } = setup((b) => {
      if (b.version > 0) throw new Error("DB の障害");
    });
    const id = await create();

    await expect(commands.rename(id, "改名")).rejects.toThrow("DB の障害");
  });
});
