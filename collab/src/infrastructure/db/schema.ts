// collab のデータベース。backend とは別のデータベースで、collab だけが読み書きする。

import { customType, pgTable, text, timestamp } from "drizzle-orm/pg-core";

const bytea = customType<{ data: Uint8Array }>({ dataType: () => "bytea" });

/** Yjs のドキュメント。name はクライアントが接続するときに指定する名前。 */
export const documents = pgTable("documents", {
  name: text("name").primaryKey(),
  /** Yjs が符号化したドキュメントの全体。 */
  state: bytea("state").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
