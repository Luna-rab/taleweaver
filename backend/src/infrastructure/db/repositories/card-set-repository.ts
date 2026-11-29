import { and, eq, sql } from "drizzle-orm";

import type { CardSet } from "../../../domain/aggregates/card-set/entities/card-set.js";
import type { CardSetRepository } from "../../../domain/ports/card-set-repository.js";
import { OptimisticLockError } from "../../../domain/ports/optimistic-lock-error.js";
import type { CardSetId } from "../../../domain/value-objects/card-set-id.js";
import type { CardSetPrefix } from "../../../domain/value-objects/card-set-prefix.js";
import type { CardSetSourceId } from "../../../domain/value-objects/card-set-source-id.js";
import type { Tx } from "../client.js";
import { cardSetIdRowSchema, cardSetRowSchema } from "../rows/card-set.js";
import { parseRow } from "../rows/corrupt-row.js";
import { cardSets } from "../schema.js";

export class DrizzleCardSetRepository implements CardSetRepository {
  readonly #tx: Tx;

  constructor(tx: Tx) {
    this.#tx = tx;
  }

  async findBySourceId(sourceId: CardSetSourceId): Promise<CardSet | null> {
    const [row] = await this.#tx.select().from(cardSets).where(eq(cardSets.sourceId, sourceId));
    return row === undefined ? null : parseRow("card_sets", cardSetRowSchema, row);
  }

  async findByPrefix(prefix: CardSetPrefix): Promise<CardSet | null> {
    const [row] = await this.#tx.select().from(cardSets).where(eq(cardSets.prefix, prefix));
    return row === undefined ? null : parseRow("card_sets", cardSetRowSchema, row);
  }

  async findIdBySourceId(sourceId: CardSetSourceId): Promise<CardSetId | null> {
    const [row] = await this.#tx
      .select({ id: cardSets.id })
      .from(cardSets)
      .where(eq(cardSets.sourceId, sourceId));
    return row === undefined ? null : parseRow("card_sets", cardSetIdRowSchema, row).id;
  }

  async save(cardSet: CardSet): Promise<void> {
    const values = {
      sourceId: cardSet.sourceId,
      prefix: cardSet.prefix,
      name: cardSet.name,
      language: cardSet.language,
      releaseDate: cardSet.releaseDate,
      sourceUpdatedAt: cardSet.sourceUpdatedAt,
    };
    if (cardSet.version === 0) {
      await this.#tx.insert(cardSets).values({ id: cardSet.id, version: 1, ...values });
      return;
    }
    const updated = await this.#tx
      .update(cardSets)
      .set({ ...values, version: sql`${cardSets.version} + 1` })
      .where(and(eq(cardSets.id, cardSet.id), eq(cardSets.version, cardSet.version)))
      .returning({ id: cardSets.id });
    if (updated.length === 0) throw new OptimisticLockError("セット", cardSet.id, cardSet.version);
  }
}
