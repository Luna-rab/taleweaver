import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import * as schema from "./schema.js";

export type Database = ReturnType<typeof drizzle<typeof schema>>;

/** url のデータベースにつなぐ。使い終えたら close を呼び、接続を閉じる。 */
export function connect(url: string): { db: Database; close: () => Promise<void> } {
  const pool = new Pool({ connectionString: url });
  return { db: drizzle(pool, { schema }), close: () => pool.end() };
}
