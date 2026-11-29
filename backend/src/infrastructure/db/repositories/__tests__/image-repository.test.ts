import { randomUUIDv7 } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Image } from "../../../../domain/aggregates/image/entities/image.js";
import { OptimisticLockError } from "../../../../domain/ports/optimistic-lock-error.js";
import { UniqueKeyConflictError } from "../../../../domain/ports/unique-key-conflict-error.js";
import { ByteSize } from "../../../../domain/value-objects/byte-size.js";
import { ETag } from "../../../../domain/value-objects/etag.js";
import { ImageContentType } from "../../../../domain/value-objects/image-content-type.js";
import { ImageDimensions } from "../../../../domain/value-objects/image-dimensions.js";
import { ImageId } from "../../../../domain/value-objects/image-id.js";
import { StorageKey } from "../../../../domain/value-objects/storage-key.js";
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

function image(overrides: Partial<Image> = {}): Image {
  const id = ImageId(randomUUIDv7());
  return {
    id,
    version: 0,
    storageKey: StorageKey(`images/${id}/${randomUUIDv7()}.jpg`),
    contentType: ImageContentType("image/jpeg"),
    dimensions: ImageDimensions({ width: 500, height: 700 }),
    byteSize: ByteSize(12_345),
    source: { etag: ETag('"abc"') },
    ...overrides,
  };
}

describe("DrizzleImageRepository", () => {
  it("版 0 の画像を版 1 で追加し、id で読める", async () => {
    const saved = image();
    await uow.run((tx) => tx.images.save(saved));
    expect(await uow.run((tx) => tx.images.findById(saved.id))).toEqual({ ...saved, version: 1 });
  });

  it("取得元が ETag を返さなかった画像は、ETag を null のまま読める", async () => {
    const saved = image({ source: { etag: null } });
    await uow.run((tx) => tx.images.save(saved));
    expect(await uow.run((tx) => tx.images.findById(saved.id))).toEqual({ ...saved, version: 1 });
  });

  it("無い画像は null を返す", async () => {
    expect(await uow.run((tx) => tx.images.findById(ImageId(randomUUIDv7())))).toBeNull();
  });

  it("読んだときの版で書き換えると版を 1 上げ、古い版で書き換えると OptimisticLockError を投げて変えない", async () => {
    const saved = image();
    await uow.run((tx) => tx.images.save(saved));
    const replaced = {
      ...saved,
      version: 1,
      storageKey: StorageKey(`images/${saved.id}/replaced.png`),
      contentType: ImageContentType("image/png"),
      dimensions: ImageDimensions({ width: 600, height: 840 }),
      byteSize: ByteSize(54_321),
      source: { etag: ETag('"def"') },
    };
    await uow.run((tx) => tx.images.save(replaced));

    const stale = { ...saved, version: 1, storageKey: StorageKey(`images/${saved.id}/stale.jpg`) };
    await expect(uow.run((tx) => tx.images.save(stale))).rejects.toBeInstanceOf(
      OptimisticLockError,
    );
    expect(await uow.run((tx) => tx.images.findById(saved.id))).toEqual({
      ...replaced,
      version: 2,
    });
  });

  it("ほかの画像と同じストレージのキーで追加すると、UniqueKeyConflictError を投げる", async () => {
    const saved = image();
    await uow.run((tx) => tx.images.save(saved));
    await expect(
      uow.run((tx) => tx.images.save(image({ storageKey: saved.storageKey }))),
    ).rejects.toBeInstanceOf(UniqueKeyConflictError);
  });
});
