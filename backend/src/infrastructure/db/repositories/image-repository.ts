import { and, eq, sql } from "drizzle-orm";

import type { Image } from "../../../domain/aggregates/image/entities/image.js";
import type { ImageRepository } from "../../../domain/ports/image-repository.js";
import { OptimisticLockError } from "../../../domain/ports/optimistic-lock-error.js";
import type { ImageId } from "../../../domain/value-objects/image-id.js";
import type { Tx } from "../client.js";
import { parseRow } from "../rows/corrupt-row.js";
import { imageRowSchema } from "../rows/image.js";
import { images } from "../schema.js";

export class DrizzleImageRepository implements ImageRepository {
  readonly #tx: Tx;

  constructor(tx: Tx) {
    this.#tx = tx;
  }

  async findById(id: ImageId): Promise<Image | null> {
    const [row] = await this.#tx.select().from(images).where(eq(images.id, id));
    return row === undefined ? null : parseRow("images", imageRowSchema, row);
  }

  async save(image: Image): Promise<void> {
    const values = {
      storageKey: image.storageKey,
      contentType: image.contentType,
      width: image.dimensions.width,
      height: image.dimensions.height,
      byteSize: image.byteSize,
      sourceEtag: image.source?.etag ?? null,
    };
    if (image.version === 0) {
      await this.#tx
        .insert(images)
        .values({ id: image.id, version: 1, createdAt: image.createdAt, ...values });
      return;
    }
    const updated = await this.#tx
      .update(images)
      .set({ ...values, version: sql`${images.version} + 1` })
      .where(and(eq(images.id, image.id), eq(images.version, image.version)))
      .returning({ id: images.id });
    if (updated.length === 0) throw new OptimisticLockError("画像", image.id, image.version);
  }
}
