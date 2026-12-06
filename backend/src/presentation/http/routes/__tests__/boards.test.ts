import { randomUUIDv7 } from "node:crypto";

import { describe, expect, it, vi } from "vitest";

import type { BoardQueries, BoardView } from "../../../../application/queries/board-queries.js";
import type { BoardCommands } from "../../../../application/use-cases/board-command-results.js";
import { CanvasId } from "../../../../domain/value-objects/canvas-id.js";
import { boardRoutes } from "../boards.js";

const BOARD = { id: randomUUIDv7(), name: "デッキ案" } as unknown as BoardView;
const RENAMED = { ...BOARD, name: "改名" } as unknown as BoardView;
const CANVAS_ID = CanvasId(randomUUIDv7());

function setup(queries: Partial<BoardQueries> = {}, commands: Partial<BoardCommands> = {}) {
  const boards: BoardQueries = {
    listBoards: vi.fn(async (page) => ({ items: [BOARD], total: 1, ...page })),
    findBoard: vi.fn(async () => BOARD),
    ...queries,
  };
  const boardCommands: BoardCommands = {
    create: vi.fn(async () => ({ kind: "created" as const, board: BOARD })),
    rename: vi.fn(async () => ({ kind: "renamed" as const, board: RENAMED })),
    remove: vi.fn(async () => ({ kind: "deleted" as const })),
    addCanvas: vi.fn(async () => ({ kind: "added" as const, board: BOARD, canvasId: CANVAS_ID })),
    renameCanvas: vi.fn(async () => ({ kind: "changed" as const, board: RENAMED })),
    moveCanvas: vi.fn(async () => ({ kind: "changed" as const, board: RENAMED })),
    duplicateCanvas: vi.fn(async () => ({
      kind: "added" as const,
      board: BOARD,
      canvasId: CANVAS_ID,
    })),
    removeCanvas: vi.fn(async () => ({ kind: "changed" as const, board: RENAMED })),
    ...commands,
  };
  return { routes: boardRoutes({ boards, boardCommands }), boards, boardCommands };
}

const json = (method: string, body: unknown) => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

describe("GET /", () => {
  it("limit と offset を省けば 50 件目まで（offset 0）を返す", async () => {
    const { routes, boards } = setup();

    const res = await routes.request("/");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ items: [BOARD], total: 1, limit: 50, offset: 0 });
    expect(boards.listBoards).toHaveBeenCalledWith({ limit: 50, offset: 0 });
  });

  it("limit が範囲の外なら 400 にし、query を呼ばない", async () => {
    const { routes, boards } = setup();

    const res = await routes.request("/?limit=101");

    expect(res.status).toBe(400);
    expect(boards.listBoards).not.toHaveBeenCalled();
  });
});

describe("GET /:id", () => {
  it("見つかればそのボードを返す", async () => {
    const { routes, boards } = setup();

    const res = await routes.request(`/${BOARD.id}`);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(BOARD);
    expect(boards.findBoard).toHaveBeenCalledWith(BOARD.id);
  });

  it("見つからなければ 404 を返す", async () => {
    const { routes } = setup({ findBoard: async () => null });

    const res = await routes.request(`/${randomUUIDv7()}`);

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: expect.any(String) });
  });
});

describe("POST /", () => {
  it("名前を渡して作らせ、201 で作ったボードを返す", async () => {
    const { routes, boardCommands } = setup();

    const res = await routes.request("/", json("POST", { name: "デッキ案" }));

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual(BOARD);
    expect(boardCommands.create).toHaveBeenCalledWith("デッキ案");
  });

  it("集約が拒否したら 422 で理由を返す", async () => {
    const { routes } = setup({}, { create: async () => ({ kind: "rejected", reason: "空" }) });

    const res = await routes.request("/", json("POST", { name: "" }));

    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ error: "空" });
  });

  it.each([{}, { name: 1 }])("本文が %j なら 400 にし、作らせない", async (body) => {
    const { routes, boardCommands } = setup();

    const res = await routes.request("/", json("POST", body));

    expect(res.status).toBe(400);
    expect(boardCommands.create).not.toHaveBeenCalled();
  });
});

describe("PATCH /:id", () => {
  it("名前を変えさせ、200 で変えた後のボードを返す", async () => {
    const { routes, boardCommands } = setup();

    const res = await routes.request(`/${BOARD.id}`, json("PATCH", { name: "改名" }));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(RENAMED);
    expect(boardCommands.rename).toHaveBeenCalledWith(BOARD.id, "改名");
  });

  it.each([
    [{ kind: "rejected", reason: "空" } as const, 422],
    [{ kind: "notFound" } as const, 404],
    [{ kind: "conflicted" } as const, 409],
  ])("結果が %j なら %i を返す", async (result, status) => {
    const { routes } = setup({}, { rename: async () => result });

    const res = await routes.request(`/${BOARD.id}`, json("PATCH", { name: "改名" }));

    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error: expect.any(String) });
  });

  it("id が UUID でなければ 400 にし、変えさせない", async () => {
    const { routes, boardCommands } = setup();

    const res = await routes.request("/not-a-uuid", json("PATCH", { name: "改名" }));

    expect(res.status).toBe(400);
    expect(boardCommands.rename).not.toHaveBeenCalled();
  });
});

describe("DELETE /:id", () => {
  it("消させ、204 を返す", async () => {
    const { routes, boardCommands } = setup();

    const res = await routes.request(`/${BOARD.id}`, { method: "DELETE" });

    expect(res.status).toBe(204);
    expect(boardCommands.remove).toHaveBeenCalledWith(BOARD.id);
  });

  it.each([
    [{ kind: "rejected", reason: "持ち主ではない" } as const, 422],
    [{ kind: "notFound" } as const, 404],
    [{ kind: "conflicted" } as const, 409],
  ])("結果が %j なら %i を返す", async (result, status) => {
    const { routes } = setup({}, { remove: async () => result });

    const res = await routes.request(`/${BOARD.id}`, { method: "DELETE" });

    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error: expect.any(String) });
  });
});

const CANVAS = `/${BOARD.id}/canvases/${CANVAS_ID}`;

describe("POST /:id/canvases", () => {
  it("キャンバスを足させ、201 で足した後のボードと足したキャンバスの id を返す", async () => {
    const { routes, boardCommands } = setup();

    const res = await routes.request(`/${BOARD.id}/canvases`, { method: "POST" });

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ board: BOARD, canvasId: CANVAS_ID });
    expect(boardCommands.addCanvas).toHaveBeenCalledWith(BOARD.id);
  });
});

describe("PATCH /:id/canvases/:canvasId", () => {
  it("名前を変えさせ、200 で変えた後のボードを返す", async () => {
    const { routes, boardCommands } = setup();

    const res = await routes.request(CANVAS, json("PATCH", { name: "サイド" }));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(RENAMED);
    expect(boardCommands.renameCanvas).toHaveBeenCalledWith(BOARD.id, CANVAS_ID, "サイド");
  });

  it("キャンバスの id が UUID でなければ 400 にし、変えさせない", async () => {
    const { routes, boardCommands } = setup();

    const res = await routes.request(
      `/${BOARD.id}/canvases/not-a-uuid`,
      json("PATCH", { name: "サイド" }),
    );

    expect(res.status).toBe(400);
    expect(boardCommands.renameCanvas).not.toHaveBeenCalled();
  });
});

describe("POST /:id/canvases/:canvasId/move", () => {
  it("並べ替えさせ、200 で変えた後のボードを返す", async () => {
    const { routes, boardCommands } = setup();

    const res = await routes.request(`${CANVAS}/move`, json("POST", { index: 2 }));

    expect(res.status).toBe(200);
    expect(boardCommands.moveCanvas).toHaveBeenCalledWith(BOARD.id, CANVAS_ID, 2);
  });

  it("index が整数でなければ 400 にし、並べ替えさせない", async () => {
    const { routes, boardCommands } = setup();

    const res = await routes.request(`${CANVAS}/move`, json("POST", { index: 0.5 }));

    expect(res.status).toBe(400);
    expect(boardCommands.moveCanvas).not.toHaveBeenCalled();
  });
});

describe("POST /:id/canvases/:canvasId/duplicate", () => {
  it("写させ、201 で写した後のボードと写しの id を返す", async () => {
    const { routes, boardCommands } = setup();

    const res = await routes.request(`${CANVAS}/duplicate`, { method: "POST" });

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ board: BOARD, canvasId: CANVAS_ID });
    expect(boardCommands.duplicateCanvas).toHaveBeenCalledWith(BOARD.id, CANVAS_ID);
  });
});

describe("DELETE /:id/canvases/:canvasId", () => {
  it("削除させ、200 で削除した後のボードを返す", async () => {
    const { routes, boardCommands } = setup();

    const res = await routes.request(CANVAS, { method: "DELETE" });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(RENAMED);
    expect(boardCommands.removeCanvas).toHaveBeenCalledWith(BOARD.id, CANVAS_ID);
  });
});

describe("キャンバスの API が受けた結果", () => {
  const failures = [
    [{ kind: "rejected", reason: "最後のキャンバス" } as const, 422],
    [{ kind: "notFound" } as const, 404],
    [{ kind: "conflicted" } as const, 409],
  ] as const;

  it.each(failures)("足す操作の結果が %j なら %i を返す", async (result, status) => {
    const { routes } = setup(
      {},
      { addCanvas: async () => result, duplicateCanvas: async () => result },
    );

    for (const req of [
      routes.request(`/${BOARD.id}/canvases`, { method: "POST" }),
      routes.request(`${CANVAS}/duplicate`, { method: "POST" }),
    ]) {
      const res = await req;
      expect(res.status).toBe(status);
      expect(await res.json()).toEqual({ error: expect.any(String) });
    }
  });

  it.each(failures)("変える操作の結果が %j なら %i を返す", async (result, status) => {
    const { routes } = setup(
      {},
      {
        renameCanvas: async () => result,
        moveCanvas: async () => result,
        removeCanvas: async () => result,
      },
    );

    for (const req of [
      routes.request(CANVAS, json("PATCH", { name: "サイド" })),
      routes.request(`${CANVAS}/move`, json("POST", { index: 0 })),
      routes.request(CANVAS, { method: "DELETE" }),
    ]) {
      const res = await req;
      expect(res.status).toBe(status);
      expect(await res.json()).toEqual({ error: expect.any(String) });
    }
  });
});
