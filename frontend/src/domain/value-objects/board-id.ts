import type { BoardId as BackendBoardId } from "@taleweaver/backend/api";
import { z } from "zod";

import { createBrand } from "@/lib/brand";

/** ボードの id。backend が振る。collab のドキュメントの名前にも使う。型は backend のもの。 */
export type BoardId = BackendBoardId;

export const BoardId = createBrand<BoardId>();

/**
 * URL から来た文字列をボードの id にする。UUID の形でなければ null。
 * 形の合わない id を backend に送ると 400 になるが、hono の RPC の型は検証の失敗の応答を持たず、
 * 「ボードがない」として扱えないため、送る前に断る。
 */
export function parseBoardId(value: string): BoardId | null {
  return z.uuid().safeParse(value).success ? BoardId(value) : null;
}
