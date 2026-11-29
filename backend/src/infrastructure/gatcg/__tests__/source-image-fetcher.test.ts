import { crc32, deflateSync } from "node:zlib";

import { afterEach, describe, expect, it } from "vitest";

import { ImageSourcePath } from "../../../domain/value-objects/image-source-path.js";
import { GatcgSourceImageFetcher } from "../source-image-fetcher.js";
import { type TestServer, startTestServer } from "./helpers/test-server.js";

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

/** 幅と高さの違う、灰色 8 bit の PNG を作る。幅と高さを取り違えたら分かるようにする。 */
function png(width: number, height: number): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.writeUInt8(8, 8);
  const rows = Buffer.alloc((width + 1) * height);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const path = ImageSourcePath("/cards/images/abc.png");

describe("GatcgSourceImageFetcher", () => {
  let server: TestServer | undefined;

  afterEach(async () => {
    await server?.close();
    server = undefined;
  });

  it("取得した画像の大きさ・バイト数・ETag を返し、MIME タイプから引数を除いて小文字にする", async () => {
    const image = png(3, 2);
    server = await startTestServer((_, response) => {
      response.writeHead(200, { "content-type": "IMAGE/PNG; charset=binary", etag: '"v1"' });
      response.end(image);
    });

    const download = await new GatcgSourceImageFetcher(server.baseUrl).fetch(path);

    expect(download.result).toEqual({
      kind: "fetched",
      contentType: "image/png",
      width: 3,
      height: 2,
      byteSize: image.byteLength,
      etag: '"v1"',
    });
    expect("bytes" in download && Buffer.from(download.bytes).equals(image)).toBe(true);
    expect(server.requests).toEqual(["/cards/images/abc.png"]);
  });

  it("Content-Type と ETag がなければ、MIME タイプを空にし、ETag を null にする", async () => {
    server = await startTestServer((_, response) => {
      response.writeHead(200);
      response.end(png(1, 1));
    });

    const { result } = await new GatcgSourceImageFetcher(server.baseUrl).fetch(path);

    expect(result).toMatchObject({ kind: "fetched", contentType: "", etag: null });
  });

  it("404 なら notFound を返す", async () => {
    server = await startTestServer((_, response) => {
      response.writeHead(404);
      response.end();
    });

    await expect(new GatcgSourceImageFetcher(server.baseUrl).fetch(path)).resolves.toEqual({
      result: { kind: "notFound" },
    });
  });

  it("404 以外の失敗は、取り直さずに例外を投げる", async () => {
    server = await startTestServer((_, response) => {
      response.writeHead(500);
      response.end();
    });

    await expect(new GatcgSourceImageFetcher(server.baseUrl).fetch(path)).rejects.toThrow();
    expect(server.requests).toHaveLength(1);
  });

  it("画像として読めない本文なら例外を投げる", async () => {
    server = await startTestServer((_, response) => {
      response.writeHead(200, { "content-type": "image/png" });
      response.end("not an image");
    });

    await expect(new GatcgSourceImageFetcher(server.baseUrl).fetch(path)).rejects.toThrow();
  });

  // 打ち切りまでの 10 秒を実際に待つ。AbortSignal.timeout は vitest の偽のタイマーでは進まない。
  it(
    "応答が届いた後に本文が止まっても、10 秒で打ち切って例外を投げる",
    { timeout: 15_000 },
    async () => {
      server = await startTestServer((_, response) => {
        response.writeHead(200, { "content-type": "image/png" });
        response.write(png(1, 1).subarray(0, 8));
      });
      const started = Date.now();

      await expect(new GatcgSourceImageFetcher(server.baseUrl).fetch(path)).rejects.toThrow();
      expect(Date.now() - started).toBeGreaterThanOrEqual(9_900);
    },
  );
});
