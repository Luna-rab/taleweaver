import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { OptimisticLockError } from "../../../../domain/ports/optimistic-lock-error.js";
import { UniqueKeyConflictError } from "../../../../domain/ports/unique-key-conflict-error.js";
import { CardSetName } from "../../../../domain/value-objects/card-set-name.js";
import { cardSet } from "../../__tests__/helpers/entities.js";
import { createTestDatabase, type TestDatabase } from "../../__tests__/helpers/test-database.js";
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
