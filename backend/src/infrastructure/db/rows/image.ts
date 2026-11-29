import { z } from "zod";

import type { Image } from "../../../domain/aggregates/image/entities/image.js";
import { ByteSize } from "../../../domain/value-objects/byte-size.js";
import { ETag } from "../../../domain/value-objects/etag.js";
import { ImageContentType } from "../../../domain/value-objects/image-content-type.js";
import { ImageDimensions } from "../../../domain/value-objects/image-dimensions.js";
import { ImageId } from "../../../domain/value-objects/image-id.js";
import { StorageKey } from "../../../domain/value-objects/storage-key.js";

export const imageRowSchema = z
  .object({
    id: z.uuid().transform(ImageId),
    version: z.number().int().positive(),
    storageKey: z.string().transform(StorageKey),
    contentType: z.string().transform(ImageContentType),
    width: z.number(),
    height: z.number(),
    byteSize: z.number().transform(ByteSize),
    sourceEtag: z.string().transform(ETag).nullable(),
    createdAt: z.date(),
  })
  .transform(({ width, height, sourceEtag, ...image }): Image => ({
    ...image,
    dimensions: ImageDimensions({ width, height }),
    // アップロードの機能はまだなく、画像はどれも取得元から取得したもの。アップロードを作るときに、
    // 取得元の画像かどうかを表す列を足す（source_etag の NULL は ETag を返さなかったことしか表さない）。
    source: { etag: sourceEtag },
  }));
