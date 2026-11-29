import { randomUUIDv7 } from "node:crypto";

import { sql } from "drizzle-orm";
import { DrizzleQueryError } from "drizzle-orm/errors";
import { DatabaseError } from "pg";

import type { JobRequest } from "../../application/ports/job-queue.js";
import type { JobWriter, Transaction, UnitOfWork } from "../../application/ports/unit-of-work.js";
import { UniqueKeyConflictError } from "../../domain/ports/unique-key-conflict-error.js";
import type { Database, Tx } from "./client.js";
import { JOB_CHANNEL } from "./job-notifications.js";
import { DrizzleBoardViewReader } from "./queries/board-queries.js";
import { DrizzleBoardRepository } from "./repositories/board-repository.js";
import { DrizzleCardRepository } from "./repositories/card-repository.js";
import { DrizzleCardSetRepository } from "./repositories/card-set-repository.js";
import { DrizzleImageRepository } from "./repositories/image-repository.js";
import { policyJobs } from "./schema.js";

export class DrizzleUnitOfWork implements UnitOfWork {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  async run<T>(work: (tx: Transaction) => Promise<T>): Promise<T> {
    try {
      return await this.#db.transaction(async (tx) =>
        work({
          boards: new DrizzleBoardRepository(tx),
          boardViews: new DrizzleBoardViewReader(tx),
          cards: new DrizzleCardRepository(tx),
          cardSets: new DrizzleCardSetRepository(tx),
          images: new DrizzleImageRepository(tx),
          jobs: new DrizzleJobWriter(tx),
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
  /* v8 ignore next -- @preserve 一意制約や一意索引の違反なら Postgres は必ず制約の名前を返す。名前がないのは関数で RAISE unique_violation したときだけで、その関数はない */
  return cause.constraint ?? "（名前なし）";
}

class DrizzleJobWriter implements JobWriter {
  readonly #tx: Tx;

  constructor(tx: Tx) {
    this.#tx = tx;
  }

  async enqueue(jobs: readonly JobRequest[]): Promise<void> {
    await this.#tx.insert(policyJobs).values(jobs.map((job) => ({ id: randomUUIDv7(), ...job })));
    // 通知はコミットしたときだけ届き、ロールバックすれば消える。中身は claim で読むので、合図だけを送る。
    await this.#tx.execute(sql`SELECT pg_notify(${JOB_CHANNEL}, '')`);
  }
}
