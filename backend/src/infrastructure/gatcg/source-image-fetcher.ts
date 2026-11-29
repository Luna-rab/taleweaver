import { imageSize } from "image-size";
import ky, { type KyInstance } from "ky";

import type {
  SourceImageDownload,
  SourceImageFetcher,
} from "../../application/ports/source-image-fetcher.js";
import type { ImageSourcePath } from "../../domain/value-objects/image-source-path.js";

// 画像の仕事は 1 枚のカードの面（最も多くて 17）を順に取得して置き、仕事を押さえる 5 分に収める。
// 1 面あたり、ここの 10 秒と置く（s3-image-storage.ts）の 5 秒で 15 秒、17 面で 255 秒にする。
const TIMEOUT_MS = 10_000;

/** api.gatcg.com の画像を取得する。ETag は付けない。 */
export class GatcgSourceImageFetcher implements SourceImageFetcher {
  readonly #api: KyInstance;

  constructor(baseUrl: string) {
    this.#api = ky.create({
      prefix: baseUrl,
      // 取り直しは仕事の試し直しに任せる。ここでも取り直すと、1 枚のカードの取得が 5 分に収まらない。
      retry: 0,
      // timeout は応答を待つところと本文を読むところで別々に数え、最長でその 2 倍かかる。
      // totalTimeout なら両方を合わせて TIMEOUT_MS に収まる。
      timeout: false,
      totalTimeout: TIMEOUT_MS,
      throwHttpErrors: (status) => status !== 404,
    });
  }

  async fetch(path: ImageSourcePath): Promise<SourceImageDownload> {
    const request = this.#api.get(path);
    const response = await request;
    if (response.status === 404) return { result: { kind: "notFound" } };
    // response.bytes() で読むと ky の外で読むことになり、totalTimeout が効かない。
    const bytes = await request.bytes();
    // 形式を読めなければ imageSize が例外を投げ、仕事は試し直しになる。
    const { width, height } = imageSize(bytes);
    return {
      result: {
        kind: "fetched",
        contentType: mediaType(response.headers.get("content-type") ?? ""),
        width,
        height,
        byteSize: bytes.byteLength,
        etag: response.headers.get("etag"),
      },
      bytes,
    };
  }
}

/** `image/jpeg; charset=...` のような値から、引数を除いた MIME タイプを小文字で取り出す。 */
function mediaType(contentType: string): string {
  return contentType.split(";")[0]!.trim().toLowerCase();
}
