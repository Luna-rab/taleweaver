import { eq, sql } from "drizzle-orm";

import type { DocumentStore } from "../../document-store.js";
import type { Database } from "./client.js";
import { documents } from "./schema.js";

export class PostgresDocumentStore implements DocumentStore {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  async fetch(name: string): Promise<Uint8Array | null> {
    const [row] = await this.#db
      .select({ state: documents.state })
      .from(documents)
      .where(eq(documents.name, name));
    return row?.state ?? null;
  }

  async store(name: string, state: Uint8Array): Promise<void> {
    await this.#db
      .insert(documents)
      .values({ name, state })
      .onConflictDoUpdate({ target: documents.name, set: { state, updatedAt: sql`now()` } });
  }
}
