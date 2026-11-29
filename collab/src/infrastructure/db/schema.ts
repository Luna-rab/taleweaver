import { customType, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { z } from "zod";

const bytea = customType<{ data: Uint8Array; driverData: unknown }>({
  dataType: () => "bytea",
  // pg は Buffer で返す。Buffer の部分クラスのままにせず、型どおりの Uint8Array にする。
  fromDriver: (value) => new Uint8Array(z.instanceof(Buffer).parse(value)),
});

/** Yjs のドキュメント。name はクライアントが接続するときに指定する名前。 */
export const documents = pgTable("documents", {
  name: text("name").primaryKey(),
  /** Yjs が符号化したドキュメントの全体。 */
  state: bytea("state").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
