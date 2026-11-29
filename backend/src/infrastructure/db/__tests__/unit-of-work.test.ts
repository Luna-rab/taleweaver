import { randomUUIDv7 } from "node:crypto";

import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { CardSet } from "../../../domain/aggregates/card-set/entities/card-set.js";
import type { Image } from "../../../domain/aggregates/image/entities/image.js";
import { UniqueKeyConflictError } from "../../../domain/ports/unique-key-conflict-error.js";
import { ByteSize } from "../../../domain/value-objects/byte-size.js";
import { CardSetId } from "../../../domain/value-objects/card-set-id.js";
import { CardSetLanguage } from "../../../domain/value-objects/card-set-language.js";
import { CardSetName } from "../../../domain/value-objects/card-set-name.js";
import { CardSetPrefix } from "../../../domain/value-objects/card-set-prefix.js";
import { ImageContentType } from "../../../domain/value-objects/image-content-type.js";
import { ImageDimensions } from "../../../domain/value-objects/image-dimensions.js";
import { ImageId } from "../../../domain/value-objects/image-id.js";
import { SourceId } from "../../../domain/value-objects/source-id.js";
import { StorageKey } from "../../../domain/value-objects/storage-key.js";
import { JOB_CHANNEL } from "../job-notifications.js";
import { DrizzleJobQueue } from "../job-queue.js";
import { DrizzleUnitOfWork } from "../unit-of-work.js";
import { createTestDatabase, type TestDatabase } from "./helpers/test-database.js";

let database: TestDatabase;
let uow: DrizzleUnitOfWork;

beforeAll(async () => {
  database = await createTestDatabase();
  uow = new DrizzleUnitOfWork(database.db);
});

afterAll(async () => {
  await database.drop();
});

function cardSet(overrides: Partial<CardSet> = {}): CardSet {
  const suffix = randomUUIDv7().slice(-8);
  return {
    id: CardSetId(randomUUIDv7()),
    version: 0,
    sourceId: SourceId(`set-${suffix}`),
    prefix: CardSetPrefix(`P${suffix}`.toUpperCase()),
    name: CardSetName("Test Set"),
    language: CardSetLanguage("EN"),
    releaseDate: null,
    sourceUpdatedAt: new Date("2026-01-01T00:00:00Z"),
    ...overrides,
  };
}

function image(overrides: Partial<Image> = {}): Image {
  const id = ImageId(randomUUIDv7());
  return {
    id,
    version: 0,
    storageKey: StorageKey(`images/${id}`),
    contentType: ImageContentType("image/jpeg"),
    dimensions: ImageDimensions({ width: 500, height: 700 }),
    byteSize: ByteSize(1),
    source: { etag: null },
    ...overrides,
  };
}

describe("DrizzleUnitOfWork", () => {
  it("callback が解決すればコミットし、callback の戻り値を返す", async () => {
    const set = cardSet();
    expect(
      await uow.run(async (tx) => {
        await tx.cardSets.save(set);
        return "done";
      }),
    ).toBe("done");
    expect(await uow.run((tx) => tx.cardSets.findIdBySourceId(set.sourceId))).toBe(set.id);
  });

  it("callback が例外を投げればロールバックし、同じ例外を投げる", async () => {
    const set = cardSet();
    const failure = new Error("途中で失敗した");
    await expect(
      uow.run(async (tx) => {
        await tx.cardSets.save(set);
        throw failure;
      }),
    ).rejects.toBe(failure);
    expect(await uow.run((tx) => tx.cardSets.findIdBySourceId(set.sourceId))).toBeNull();
  });

  it("一意制約に当たると、当たった制約の名前を載せた UniqueKeyConflictError を投げ、ロールバックする", async () => {
    const existing = cardSet();
    await uow.run((tx) => tx.cardSets.save(existing));
    const other = cardSet();

    const error = await uow
      .run(async (tx) => {
        await tx.cardSets.save(other);
        await tx.cardSets.save(cardSet({ prefix: existing.prefix }));
      })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UniqueKeyConflictError);
    expect((error as Error).message).toContain("card_sets_prefix_unique");
    expect(await uow.run((tx) => tx.cardSets.findIdBySourceId(other.sourceId))).toBeNull();
  });

  it("一意制約でない DB のエラーは、UniqueKeyConflictError に変えずにそのまま投げる", async () => {
    // 画像の大きさの規則に上限はないが、列は integer なので 2^31 を超える幅は DB が拒む。
    const huge = image({ dimensions: ImageDimensions({ width: 2 ** 31, height: 1 }) });
    const error = await uow.run((tx) => tx.images.save(huge)).catch((e: unknown) => e);
    expect(error).not.toBeInstanceOf(UniqueKeyConflictError);
    expect((error as Error).cause).toMatchObject({ code: "22003" });
  });

  describe("仕事の積み先", () => {
    let listener: Client;
    let received: number;
    let onNotification: () => void;

    beforeAll(async () => {
      listener = new Client({ connectionString: database.url });
      await listener.connect();
      await listener.query(`LISTEN ${JOB_CHANNEL}`);
      received = 0;
      onNotification = () => {};
      listener.on("notification", () => {
        received += 1;
        onNotification();
      });
    });

    afterAll(async () => {
      await listener.end();
    });

    function nextNotification(): Promise<void> {
      return new Promise((resolve) => {
        onNotification = resolve;
      });
    }

    it("積んだ仕事はコミットするとすぐ拾え、コミットしたときだけ通知が届く", async () => {
      const queue = new DrizzleJobQueue(database.db);
      const before = received;

      await expect(
        uow.run(async (tx) => {
          await tx.jobs.enqueue([{ kind: "rolled-back", payload: { id: "x" } }]);
          throw new Error("ロールバックさせる");
        }),
      ).rejects.toThrow();
      const notified = nextNotification();
      await uow.run((tx) =>
        tx.jobs.enqueue([
          { kind: "committed", payload: { id: "a" } },
          { kind: "committed", payload: { id: "b" } },
        ]),
      );
      await notified;

      // 通知はコミットした順に届くので、ロールバックした分が送られていれば先に届いている。
      expect(received - before).toBe(1);
      const claimed = await queue.claim(10);
      expect(claimed).toHaveLength(2);
      expect(claimed).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ kind: "committed", payload: { id: "a" } }),
          expect.objectContaining({ kind: "committed", payload: { id: "b" } }),
        ]),
      );
    });
  });
});
