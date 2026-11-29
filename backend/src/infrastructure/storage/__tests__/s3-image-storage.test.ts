import { randomUUID } from "node:crypto";

import { DeleteObjectCommand, GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { ImageContentType } from "../../../domain/value-objects/image-content-type.js";
import { StorageKey } from "../../../domain/value-objects/storage-key.js";
import { type Config, loadConfig } from "../../config.js";
import { S3ImageStorage } from "../s3-image-storage.js";

// 開発用の SeaweedFS に置く。バケットには開発中の本物の画像があるので、このテストが作ったキーだけを消す。
const prefix = `test/${randomUUID()}`;
const keys = {
  put: StorageKey(`${prefix}/put.png`),
  delete: StorageKey(`${prefix}/delete.png`),
  defaults: StorageKey(`${prefix}/defaults.png`),
};

describe("S3ImageStorage", () => {
  let config: Config;
  let client: S3Client;

  const read = async (k: StorageKey) =>
    await client.send(new GetObjectCommand({ Bucket: config.IMAGES_BUCKET, Key: k }));

  beforeAll(() => {
    // vitest は .env.development を読まないので、ここで読む。すでにある環境変数は上書きされない。
    if (process.env.S3_ENDPOINT === undefined) process.loadEnvFile(".env.development");
    config = loadConfig({ ...process.env, DATABASE_URL: "unused" });
    client = new S3Client({
      region: config.S3_REGION,
      forcePathStyle: config.S3_FORCE_PATH_STYLE,
      endpoint: config.S3_ENDPOINT,
      credentials: config.s3Credentials!,
    });
  });

  afterAll(async () => {
    await Promise.all(
      Object.values(keys).map((k) =>
        client.send(new DeleteObjectCommand({ Bucket: config.IMAGES_BUCKET, Key: k })),
      ),
    );
  });

  it("置いたファイルを、指定した MIME タイプで読み出せる", async () => {
    const k = keys.put;
    const bytes = new Uint8Array([1, 2, 3, 4]);

    await new S3ImageStorage(config).put(k, bytes, ImageContentType("image/png"));

    const object = await read(k);
    expect(object.ContentType).toBe("image/png");
    expect(await object.Body!.transformToByteArray()).toEqual(bytes);
  });

  it("消したファイルは読み出せない", async () => {
    const k = keys.delete;
    const storage = new S3ImageStorage(config);
    await storage.put(k, new Uint8Array([1]), ImageContentType("image/png"));

    await storage.delete(k);

    await expect(read(k)).rejects.toMatchObject({ name: "NoSuchKey" });
  });

  it("S3_ENDPOINT と鍵を省くと、AWS SDK の既定の接続先と認証情報を使う", async () => {
    // 本番では ECS のタスクロールなどから読む。ここでは SDK が読む環境変数で SeaweedFS に向ける。
    const saved = {
      AWS_ENDPOINT_URL_S3: process.env.AWS_ENDPOINT_URL_S3,
      AWS_ACCESS_KEY_ID: process.env.AWS_ACCESS_KEY_ID,
      AWS_SECRET_ACCESS_KEY: process.env.AWS_SECRET_ACCESS_KEY,
    };
    Object.assign(process.env, {
      AWS_ENDPOINT_URL_S3: config.S3_ENDPOINT,
      AWS_ACCESS_KEY_ID: config.s3Credentials!.accessKeyId,
      AWS_SECRET_ACCESS_KEY: config.s3Credentials!.secretAccessKey,
    });
    const k = keys.defaults;
    try {
      await new S3ImageStorage({ ...config, S3_ENDPOINT: undefined, s3Credentials: null }).put(
        k,
        new Uint8Array([9]),
        ImageContentType("image/png"),
      );
    } finally {
      for (const [name, value] of Object.entries(saved)) {
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
    }

    expect(await (await read(k)).Body!.transformToByteArray()).toEqual(new Uint8Array([9]));
  });
});
