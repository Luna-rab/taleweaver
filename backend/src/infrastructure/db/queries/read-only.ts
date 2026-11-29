import { z } from "zod";

import type { Database, Tx } from "../client.js";

/**
 * 複数の問い合わせを 1 つのスナップショットで読む。数を数えてからページを読む間にほかの処理が書いても、
 * 数とページが食い違わない。問い合わせが 1 本で済む読み取りは、これを通さずに読む。
 */
export async function readOnly<T>(db: Database, work: (tx: Tx) => Promise<T>): Promise<T> {
  return await db.transaction(work, { isolationLevel: "repeatable read", accessMode: "read only" });
}

/** ページの総数を数えた行。 */
export const countRowSchema = z.object({ total: z.number().int().nonnegative() });
