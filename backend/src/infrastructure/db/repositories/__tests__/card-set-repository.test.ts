import { randomUUIDv7 } from "node:crypto";

import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { CardSetAggregate } from "../../../../domain/aggregates/card-set/card-set-aggregate.js";
import { OptimisticLockError } from "../../../../domain/ports/optimistic-lock-error.js";
import { UniqueKeyConflictError } from "../../../../domain/ports/unique-key-conflict-error.js";
import { CardSetId } from "../../../../domain/value-objects/card-set-id.js";
import { CardSetName } from "../../../../domain/value-objects/card-set-name.js";
import { cardSet } from "../../__tests__/helpers/entities.js";
import { createTestDatabase, type TestDatabase } from "../../__tests__/helpers/test-database.js";
import { CorruptRowError } from "../../rows/corrupt-row.js";
import { DrizzleUnitOfWork } from "../../unit-of-work.js";

let database: TestDatabase;
let uow: DrizzleUnitOfWork;

beforeAll(async () => {
  database = await createTestDatabase();
  uow = new DrizzleUnitOfWork(database.db);
});

afterAll(async () => {
  await database.drop();
});

describe("DrizzleCardSetRepository", () => {
  it("版 0 のセットを版 1 で追加し、sourceId・略号・id で読める", async () => {
    const set = cardSet({ releaseDate: null });
    await uow.run((tx) => tx.cardSets.save(set));

    const saved = { ...set, version: 1 };
    expect(await uow.run((tx) => tx.cardSets.findBySourceId(set.sourceId))).toEqual(saved);
    expect(await uow.run((tx) => tx.cardSets.findByPrefix(set.prefix))).toEqual(saved);
    expect(await uow.run((tx) => tx.cardSets.findIdBySourceId(set.sourceId))).toBe(set.id);
  });

  it("版が 0 の行を読むと CorruptRowError を投げる。保存した行の版は 1 以上のため", async () => {
    const set = cardSet();
    await uow.run((tx) => tx.cardSets.save(set));
    await database.db.execute(sql`UPDATE card_sets SET version = 0 WHERE id = ${set.id}`);
    await expect(uow.run((tx) => tx.cardSets.findBySourceId(set.sourceId))).rejects.toBeInstanceOf(
      CorruptRowError,
    );
  });

  // 集約は読んだセットと取得元の値を isDeepStrictEqual で比べる。読んだ値がずれると、同期のたびに書き直す。
  it.each([
    ["発売日のある", "2026-01-02"],
    ["発売日が未定の", null],
  ])("%sセットを同じスナップショットで同期し直すと、イベントを出さない", async (_, releaseDate) => {
    const snapshot = {
      sourceId: `set-${randomUUIDv7().slice(-8)}`,
      prefix: `P${randomUUIDv7().slice(-8)}`.toUpperCase(),
      name: "Test Set",
      language: "EN",
      releaseDate,
      sourceUpdatedAt: new Date("2026-01-01T00:00:00Z"),
    };
    const syncSet = () =>
      uow.run(async (tx) => {
        const decision = await CardSetAggregate.execute(
          { type: "SyncCardSet", snapshot },
          {
            findBySourceId: (s) => tx.cardSets.findBySourceId(s),
            findByPrefix: (p) => tx.cardSets.findByPrefix(p),
            isInCurrentFetch: async () => true,
            newCardSetId: () => CardSetId(randomUUIDv7()),
          },
        );
        if (decision.kind === "rejected") throw new Error(`rejected: ${decision.reason}`);
        if (decision.events.length > 0) await tx.cardSets.save(decision.aggregate.state);
        return decision.events;
      });

    expect(await syncSet()).not.toEqual([]);
    expect(await syncSet()).toEqual([]);
  });

  it("無いセットは null を返す", async () => {
    const missing = cardSet();
    expect(await uow.run((tx) => tx.cardSets.findBySourceId(missing.sourceId))).toBeNull();
    expect(await uow.run((tx) => tx.cardSets.findByPrefix(missing.prefix))).toBeNull();
    expect(await uow.run((tx) => tx.cardSets.findIdBySourceId(missing.sourceId))).toBeNull();
  });

  it("読んだときの版で書き換えると版を 1 上げ、古い版で書き換えると OptimisticLockError を投げて変えない", async () => {
    const set = cardSet();
    await uow.run((tx) => tx.cardSets.save(set));
    const renamed = { ...set, version: 1, name: CardSetName("Renamed") };
    await uow.run((tx) => tx.cardSets.save(renamed));

    const stale = { ...set, version: 1, name: CardSetName("Stale") };
    await expect(uow.run((tx) => tx.cardSets.save(stale))).rejects.toBeInstanceOf(
      OptimisticLockError,
    );
    expect(await uow.run((tx) => tx.cardSets.findBySourceId(set.sourceId))).toEqual({
      ...renamed,
      version: 2,
    });
  });

  it("同じ sourceId のセットを新しく追加すると、UniqueKeyConflictError を投げる", async () => {
    const set = cardSet();
    await uow.run((tx) => tx.cardSets.save(set));
    const duplicate = cardSet({ sourceId: set.sourceId });
    await expect(uow.run((tx) => tx.cardSets.save(duplicate))).rejects.toBeInstanceOf(
      UniqueKeyConflictError,
    );
  });
});
