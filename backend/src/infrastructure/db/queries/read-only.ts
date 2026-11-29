import { z } from "zod";

import type { Database, Tx } from "../client.js";

/**
 * 1 つのスナップショットで読む。数を数えてからページを読む間にほかの処理が書いても、数とページが食い違わない。
 * 読む API の query はどれもこれを通す。
 */
export async function readOnly<T>(db: Database, work: (tx: Tx) => Promise<T>): Promise<T> {
  return await db.transaction(work, { isolationLevel: "repeatable read", accessMode: "read only" });
}

/** ページの総数を数えた行。 */
export const countRowSchema = z.object({ total: z.number().int().nonnegative() });
