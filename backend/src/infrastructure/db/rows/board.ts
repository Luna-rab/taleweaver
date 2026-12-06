import { z } from "zod";

import type { Board } from "../../../domain/aggregates/board/entities/board.js";
import type { Canvas } from "../../../domain/aggregates/board/entities/canvas.js";
import { BoardId } from "../../../domain/value-objects/board-id.js";
import { BoardName } from "../../../domain/value-objects/board-name.js";
import { CanvasId } from "../../../domain/value-objects/canvas-id.js";
import { CanvasName } from "../../../domain/value-objects/canvas-name.js";
import { parseRow } from "./corrupt-row.js";

export const canvasRowSchema = z.object({
  id: z.uuid().transform(CanvasId),
  name: z.string().transform(CanvasName),
}) satisfies z.ZodType<Canvas, unknown>;

/** boards の行に、board_canvases の行を position の順に並べて canvases として足したもの。 */
export const boardRowSchema = z.object({
  id: z.uuid().transform(BoardId),
  version: z.number().int().positive(),
  name: z.string().transform(BoardName),
  canvases: z.tuple([canvasRowSchema], canvasRowSchema),
  createdAt: z.date(),
  updatedAt: z.date(),
}) satisfies z.ZodType<Board, unknown>;

/**
 * boards の行と board_canvases の行を合わせてボードにする。canvasRows は position の順に読んだもの。
 * キャンバスが 1 つもないボードは壊れた行として CorruptRowError を投げる。
 */
export function parseBoards(
  boardRows: readonly { readonly id: string }[],
  canvasRows: readonly { readonly boardId: string }[],
): Board[] {
  return boardRows.map((row) =>
    parseRow("boards", boardRowSchema, {
      ...row,
      canvases: canvasRows.filter((c) => c.boardId === row.id),
    }),
  );
}
