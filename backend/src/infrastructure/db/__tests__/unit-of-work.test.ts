import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { UniqueKeyConflictError } from "../../../domain/ports/unique-key-conflict-error.js";
import { ImageDimensions } from "../../../domain/value-objects/image-dimensions.js";
import { JOB_CHANNEL } from "../job-notifications.js";
import { DrizzleJobQueue } from "../job-queue.js";
import { DrizzleUnitOfWork } from "../unit-of-work.js";
import { cardSet, image } from "./helpers/entities.js";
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
