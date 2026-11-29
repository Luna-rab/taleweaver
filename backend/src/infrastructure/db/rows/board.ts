import { z } from "zod";

import type { Board } from "../../../domain/aggregates/board/entities/board.js";
import { BoardId } from "../../../domain/value-objects/board-id.js";
import { BoardName } from "../../../domain/value-objects/board-name.js";

export const boardRowSchema = z.object({
  id: z.uuid().transform(BoardId),
  version: z.number().int().positive(),
  name: z.string().transform(BoardName),
  createdAt: z.date(),
  updatedAt: z.date(),
}) satisfies z.ZodType<Board, unknown>;
