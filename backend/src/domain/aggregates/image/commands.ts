// 画像の取得は application が行い、結果をコマンドで渡す。集約は取得した結果からイベントを決めるだけで、
// ファイルを受け取らない。ファイルは application が集約の state の storageKey に置く。

/** 取得元から画像を取得できた。値は検証前のもの。 */
export type FetchedSourceImage = {
  readonly kind: "fetched";
  readonly contentType: string;
  readonly width: number;
  readonly height: number;
  readonly byteSize: number;
  readonly etag: string | null;
};

/** 取得元が 404 を返した。 */
export type SourceImageNotFound = { readonly kind: "notFound" };

/** If-None-Match を付けて取得し、取得元が 304 を返した。 */
export type SourceImageNotModified = { readonly kind: "notModified" };

/** static な execute が受けるコマンド。Factory として、新しい画像に結び付いた集約を返す。 */
export type ImageFactoryCommand = RegisterSourceImage;

/** 1 つの画像に結び付いた集約のインスタンスに送るコマンド。保存済みの画像は load で集約にする。 */
export type ImageCommand = RefreshSourceImage;

/** 取得元の画像を初めて保存する。at は application が now で決めた、登録する時刻。 */
export type RegisterSourceImage = {
  readonly type: "RegisterSourceImage";
  readonly fetched: FetchedSourceImage | SourceImageNotFound;
  readonly at: Date;
};

/**
 * 保存済みの画像を取得元に問い合わせた結果を反映する。
 * 集約は取得元の場所を持たないので、304 が前と同じ場所への答えかを確かめられない。エディションの面の
 * imageSourcePath が変わったときは、問い合わせを積む側が ETag を付けずに取得させる。
 */
export type RefreshSourceImage = {
  readonly type: "RefreshSourceImage";
  readonly fetched: FetchedSourceImage | SourceImageNotFound | SourceImageNotModified;
};
