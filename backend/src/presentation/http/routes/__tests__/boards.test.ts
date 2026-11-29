import { randomUUIDv7 } from "node:crypto";

import { describe, expect, it, vi } from "vitest";

import type { BoardQueries, BoardView } from "../../../../application/queries/board-queries.js";
import type { BoardCommands } from "../../../../application/use-cases/board-command-results.js";
import { boardRoutes } from "../boards.js";

const BOARD = { id: randomUUIDv7(), name: "デッキ案" } as unknown as BoardView;
const RENAMED = { ...BOARD, name: "改名" } as unknown as BoardView;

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
