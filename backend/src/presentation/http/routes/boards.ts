import { Hono } from "hono";
import { z } from "zod";

import type { BoardQueries } from "../../../application/queries/board-queries.js";
import type { BoardCommands } from "../../../application/use-cases/board-command-results.js";
import { BoardId } from "../../../domain/value-objects/board-id.js";
import { pageQuery, validate } from "../validation.js";

const BOARD_NOT_FOUND = { error: "ボードがない" };
const BOARD_CONFLICTED = { error: "ほかの変更とぶつかったので保存しなかった。読み直して送り直す" };

const boardIdParam = z.object({ id: z.uuid().transform(BoardId) });
// 名前の規則は BoardName が確かめ、合わなければ集約が拒否して 422 にする。ここでは形だけを確かめる。
const boardNameBody = z.object({ name: z.string() });

export type BoardRoutesDeps = {
  readonly boards: BoardQueries;
  readonly boardCommands: BoardCommands;
};

export function boardRoutes({ boards, boardCommands }: BoardRoutesDeps) {
  return new Hono()
    .get("/", validate("query", pageQuery), async (c) => {
      return c.json(await boards.listBoards(c.req.valid("query")), 200);
    })
    .get("/:id", validate("param", boardIdParam), async (c) => {
      const board = await boards.findBoard(c.req.valid("param").id);
      return board === null ? c.json(BOARD_NOT_FOUND, 404) : c.json(board, 200);
    })
    .post("/", validate("json", boardNameBody), async (c) => {
      const result = await boardCommands.create(c.req.valid("json").name);
      return result.kind === "rejected"
        ? c.json({ error: result.reason }, 422)
        : c.json(result.board, 201);
    })
    .patch("/:id", validate("param", boardIdParam), validate("json", boardNameBody), async (c) => {
      const result = await boardCommands.rename(c.req.valid("param").id, c.req.valid("json").name);
      switch (result.kind) {
        case "renamed":
          return c.json(result.board, 200);
        case "rejected":
          return c.json({ error: result.reason }, 422);
        case "notFound":
          return c.json(BOARD_NOT_FOUND, 404);
        case "conflicted":
          return c.json(BOARD_CONFLICTED, 409);
      }
    })
    .delete("/:id", validate("param", boardIdParam), async (c) => {
      const result = await boardCommands.remove(c.req.valid("param").id);
      switch (result.kind) {
        case "deleted":
          return c.body(null, 204);
        case "rejected":
          return c.json({ error: result.reason }, 422);
        case "notFound":
          return c.json(BOARD_NOT_FOUND, 404);
        case "conflicted":
          return c.json(BOARD_CONFLICTED, 409);
      }
    });
}
