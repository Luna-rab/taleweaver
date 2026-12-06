import { Hono } from "hono";
import { z } from "zod";

import type { BoardQueries } from "../../../application/queries/board-queries.js";
import type { BoardCommands } from "../../../application/use-cases/board-command-results.js";
import { BoardId } from "../../../domain/value-objects/board-id.js";
import { CanvasId } from "../../../domain/value-objects/canvas-id.js";
import { pageQuery, validate } from "../validation.js";

const BOARD_NOT_FOUND = { error: "ボードがない" };
const BOARD_CONFLICTED = { error: "ほかの変更とぶつかったので保存しなかった。読み直して送り直す" };

const boardIdParam = z.object({ id: z.uuid().transform(BoardId) });
const canvasParam = z.object({
  id: z.uuid().transform(BoardId),
  canvasId: z.uuid().transform(CanvasId),
});
// 名前の規則は BoardName・CanvasName が確かめ、合わなければ集約が拒否して 422 にする。ここでは形だけを確かめる。
const nameBody = z.object({ name: z.string() });
// 並びの範囲は集約が確かめ、外なら 422 にする。
const moveBody = z.object({ index: z.number().int() });

export type BoardRoutesDeps = {
  readonly boards: BoardQueries;
  readonly boardCommands: BoardCommands;
};

export function boardRoutes({ boards, boardCommands }: BoardRoutesDeps) {
  return (
    new Hono()
      .get("/", validate("query", pageQuery), async (c) => {
        return c.json(await boards.listBoards(c.req.valid("query")), 200);
      })
      .get("/:id", validate("param", boardIdParam), async (c) => {
        const board = await boards.findBoard(c.req.valid("param").id);
        return board === null ? c.json(BOARD_NOT_FOUND, 404) : c.json(board, 200);
      })
      .post("/", validate("json", nameBody), async (c) => {
        const result = await boardCommands.create(c.req.valid("json").name);
        return result.kind === "rejected"
          ? c.json({ error: result.reason }, 422)
          : c.json(result.board, 201);
      })
      .patch("/:id", validate("param", boardIdParam), validate("json", nameBody), async (c) => {
        const result = await boardCommands.rename(
          c.req.valid("param").id,
          c.req.valid("json").name,
        );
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
      })
      // キャンバスを変える API は、どれも変えた後のボードを返す。画面はキャンバスの並びをボードごと置き換える。
      // ボードにないキャンバスを指したら、集約が拒否するので 422 にする。
      .post("/:id/canvases", validate("param", boardIdParam), async (c) => {
        const result = await boardCommands.addCanvas(c.req.valid("param").id);
        switch (result.kind) {
          case "added":
            return c.json({ board: result.board, canvasId: result.canvasId }, 201);
          case "rejected":
            return c.json({ error: result.reason }, 422);
          case "notFound":
            return c.json(BOARD_NOT_FOUND, 404);
          case "conflicted":
            return c.json(BOARD_CONFLICTED, 409);
        }
      })
      .patch(
        "/:id/canvases/:canvasId",
        validate("param", canvasParam),
        validate("json", nameBody),
        async (c) => {
          const { id, canvasId } = c.req.valid("param");
          const result = await boardCommands.renameCanvas(id, canvasId, c.req.valid("json").name);
          switch (result.kind) {
            case "changed":
              return c.json(result.board, 200);
            case "rejected":
              return c.json({ error: result.reason }, 422);
            case "notFound":
              return c.json(BOARD_NOT_FOUND, 404);
            case "conflicted":
              return c.json(BOARD_CONFLICTED, 409);
          }
        },
      )
      .post(
        "/:id/canvases/:canvasId/move",
        validate("param", canvasParam),
        validate("json", moveBody),
        async (c) => {
          const { id, canvasId } = c.req.valid("param");
          const result = await boardCommands.moveCanvas(id, canvasId, c.req.valid("json").index);
          switch (result.kind) {
            case "changed":
              return c.json(result.board, 200);
            case "rejected":
              return c.json({ error: result.reason }, 422);
            case "notFound":
              return c.json(BOARD_NOT_FOUND, 404);
            case "conflicted":
              return c.json(BOARD_CONFLICTED, 409);
          }
        },
      )
      // 中身は写さない。返した canvasId のドキュメントに、frontend が collab で写し元の中身を写す。
      .post("/:id/canvases/:canvasId/duplicate", validate("param", canvasParam), async (c) => {
        const { id, canvasId } = c.req.valid("param");
        const result = await boardCommands.duplicateCanvas(id, canvasId);
        switch (result.kind) {
          case "added":
            return c.json({ board: result.board, canvasId: result.canvasId }, 201);
          case "rejected":
            return c.json({ error: result.reason }, 422);
          case "notFound":
            return c.json(BOARD_NOT_FOUND, 404);
          case "conflicted":
            return c.json(BOARD_CONFLICTED, 409);
        }
      })
      .delete("/:id/canvases/:canvasId", validate("param", canvasParam), async (c) => {
        const { id, canvasId } = c.req.valid("param");
        const result = await boardCommands.removeCanvas(id, canvasId);
        switch (result.kind) {
          case "changed":
            return c.json(result.board, 200);
          case "rejected":
            return c.json({ error: result.reason }, 422);
          case "notFound":
            return c.json(BOARD_NOT_FOUND, 404);
          case "conflicted":
            return c.json(BOARD_CONFLICTED, 409);
        }
      })
  );
}
