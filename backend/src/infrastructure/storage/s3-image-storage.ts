import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

import type { ImageStorage } from "../../application/ports/image-storage.js";
import type { ImageContentType } from "../../domain/value-objects/image-content-type.js";
import type { StorageKey } from "../../domain/value-objects/storage-key.js";
import type { Config } from "../config.js";

// 画像の仕事は 1 枚のカードの面（最も多くて 17）を順に取得して置き、仕事を押さえる 5 分に収める。
// 1 面あたり、取得（source-image-fetcher.ts）の 10 秒とここの 5 秒で 15 秒、17 面で 255 秒にする。
const PUT_TIMEOUT_MS = 5_000;

/** S3 互換のストレージ。開発では SeaweedFS、本番では AWS の S3 に置く。 */
export class S3ImageStorage implements ImageStorage {
  readonly #client: S3Client;
  readonly #bucket: string;

  constructor(
    config: Pick<
      Config,
      "S3_REGION" | "S3_FORCE_PATH_STYLE" | "S3_ENDPOINT" | "s3Credentials" | "IMAGES_BUCKET"
    >,
  ) {
    this.#client = new S3Client({
      region: config.S3_REGION,
      forcePathStyle: config.S3_FORCE_PATH_STYLE,
      ...(config.S3_ENDPOINT === undefined ? {} : { endpoint: config.S3_ENDPOINT }),
      ...(config.s3Credentials === null ? {} : { credentials: config.s3Credentials }),
    });
    this.#bucket = config.IMAGES_BUCKET;
  }

  async put(key: StorageKey, bytes: Uint8Array, contentType: ImageContentType): Promise<void> {
    await this.#client.send(
      new PutObjectCommand({
        Bucket: this.#bucket,
        Key: key,
        Body: bytes,
        ContentType: contentType,
      }),
      { abortSignal: AbortSignal.timeout(PUT_TIMEOUT_MS) },
    );
  }

  async delete(key: StorageKey): Promise<void> {
    await this.#client.send(new DeleteObjectCommand({ Bucket: this.#bucket, Key: key }));
  }
}
