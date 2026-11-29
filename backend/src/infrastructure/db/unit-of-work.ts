import { eq } from "drizzle-orm";
import { DrizzleQueryError } from "drizzle-orm/errors";
import { DatabaseError } from "pg";

import { subscriptions } from "../../application/policies/subscriptions.js";
import type {
  AggregateRef,
  EventStore,
  Transaction,
  UnitOfWork,
} from "../../application/ports/unit-of-work.js";
import { UniqueKeyConflictError } from "../../domain/ports/unique-key-conflict-error.js";
import type { UuidV7IdGenerator } from "../id-generator.js";
import type { Database, Tx } from "./client.js";
import { DrizzleCardRepository } from "./repositories/card-repository.js";
import { DrizzleCardSetRepository } from "./repositories/card-set-repository.js";
import { DrizzleImageRepository } from "./repositories/image-repository.js";
import { domainEvents, policyJobs } from "./schema.js";

export class DrizzleUnitOfWork implements UnitOfWork {
  readonly #db: Database;
  readonly #ids: UuidV7IdGenerator;

  constructor(db: Database, ids: UuidV7IdGenerator) {
    this.#db = db;
    this.#ids = ids;
  }

  async run<T>(work: (tx: Transaction) => Promise<T>): Promise<T> {
    try {
      return await this.#db.transaction(async (tx) =>
        work({
          cards: new DrizzleCardRepository(tx),
          cardSets: new DrizzleCardSetRepository(tx),
          images: new DrizzleImageRepository(tx),
          events: new DrizzleEventStore(tx, this.#ids),
        }),
      );
    } catch (error) {
      const constraint = uniqueViolation(error);
      if (constraint === null) throw error;
      throw new UniqueKeyConflictError(constraint);
    }
  }
}

/** 一意制約の違反（Postgres の 23505）なら、当たった制約の名前を返す。drizzle は pg のエラーを cause に包む。 */
function uniqueViolation(error: unknown): string | null {
  const cause = error instanceof DrizzleQueryError ? error.cause : error;
  if (!(cause instanceof DatabaseError) || cause.code !== "23505") return null;
  return cause.constraint ?? "（名前なし）";
}

class DrizzleEventStore implements EventStore {
  readonly #tx: Tx;
  readonly #ids: UuidV7IdGenerator;

  constructor(tx: Tx, ids: UuidV7IdGenerator) {
    this.#tx = tx;
    this.#ids = ids;
  }

  async append(
    aggregate: AggregateRef,
    events: readonly { readonly type: string }[],
    occurredAt: Date,
  ): Promise<void> {
    const rows = events.map((event) => ({
      id: this.#ids.newRowId(),
      aggregateType: aggregate.type,
      aggregateId: aggregate.id,
      type: event.type,
      payload: event,
      occurredAt,
    }));
    await this.#tx.insert(domainEvents).values(rows);

    const jobs = rows.flatMap((row) =>
      (subscriptions.get(row.type) ?? []).map((kind) => ({
        id: this.#ids.newRowId(),
        kind,
        payload: { eventId: row.id },
      })),
    );
    if (jobs.length > 0) await this.#tx.insert(policyJobs).values(jobs);
  }

  async findById(id: string): Promise<{ readonly type: string } | null> {
    const [row] = await this.#tx
      .select({ payload: domainEvents.payload })
      .from(domainEvents)
      .where(eq(domainEvents.id, id));
    // payload は append が書いた集約のイベントそのものなので、形を確かめずに型だけを付ける。
    return row === undefined ? null : (row.payload as { readonly type: string });
  }
}
