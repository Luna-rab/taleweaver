import { ByteSize } from "../../value-objects/byte-size.js";
import { ETag } from "../../value-objects/etag.js";
import { ImageContentType } from "../../value-objects/image-content-type.js";
import { ImageDimensions } from "../../value-objects/image-dimensions.js";
import type { ImageId } from "../../value-objects/image-id.js";
import { ImageSourceUrl } from "../../value-objects/image-source-url.js";
import { ensure } from "../../value-objects/utils/rule-violation.js";
import { assertNever } from "../assert-never.js";
import { accepted, type BoundDecision, type Decision, decide } from "../decision.js";
import type {
  FetchedSourceImage,
  ImageFactoryCommand,
  ImageCommand,
  RefreshSourceImage,
  RegisterSourceImage,
  SourceImageNotFound,
} from "./commands.js";
import type { Image } from "./entities/image.js";
import type { ImageEvent } from "./events.js";
import type { ImageOperations } from "./operations.js";

/**
 * 自前のストレージに保存した画像を扱う集約。ファイルの読み書きはせず、取得した結果からイベントと次の状態を決める。
 * application は、accepted の events が空でなければ、ファイルを置いてから state を repository.save に渡す。
 *
 * 1 つのインスタンスは、作られたときから 1 つの画像に結び付く。static な execute が新しい画像を作り、
 * load が保存済みの画像を読んで、結び付いた集約を作る。保存したら、インスタンスは捨てる。
 */
export class ImageAggregate {
  #state: Image;
  readonly #ops: ImageOperations;

  private constructor(state: Image, ops: ImageOperations) {
    this.#state = state;
    this.#ops = ops;
  }

  /** 最後のコマンドを処理した後の状態。拒否したときは前の状態のまま。 */
  get state(): Image {
    return this.#state;
  }

  static async execute(
    command: ImageFactoryCommand,
    ops: ImageOperations,
  ): Promise<BoundDecision<ImageAggregate, ImageEvent>> {
    const { type } = command;
    switch (type) {
      case "RegisterSourceImage":
        return await ImageAggregate.#register(command, ops);
      default:
        return assertNever(type);
    }
  }

  /** 保存済みの画像を読んで集約にする。指した画像が無いのは手順の誤りなので、例外を投げる。 */
  static async load(id: ImageId, ops: ImageOperations): Promise<ImageAggregate> {
    const image = await ops.findById(id);
    if (image === null) throw new Error(`画像 ${id} が保存されていない`);
    return new ImageAggregate(image, ops);
  }

  async execute(command: ImageCommand): Promise<Decision<ImageEvent>> {
    const { type } = command;
    switch (type) {
      case "RefreshSourceImage":
        return await this.#refresh(command);
      default:
        return assertNever(type);
    }
  }

  /** 取得元の画像を新しい画像として登録する。取得元に無いか、画像として受け付けられなければ拒否する。 */
  static async #register(
    command: RegisterSourceImage,
    ops: ImageOperations,
  ): Promise<BoundDecision<ImageAggregate, ImageEvent>> {
    return await decide(() => {
      const fetched = parseFetched(command.fetched);
      const id = ops.newImageId();
      const image = toImage(id, ImageSourceUrl(command.sourceUrl), fetched, ops);
      return {
        aggregate: new ImageAggregate(image, ops),
        events: [{ type: "ImageRegistered" as const, imageId: id, image }],
      };
    });
  }

  /**
   * 取得元に問い合わせた結果を反映する。304 なら空の events、取得できれば新しいキーで
   * ImageReplaced を返す。取得元から消えていたら拒否し、保存済みの画像は残す。
   */
  async #refresh(command: RefreshSourceImage): Promise<Decision<ImageEvent>> {
    const ops = this.#ops;
    const existing = this.#state;
    if (existing.source === null) {
      throw new Error(`画像 ${existing.id} はアップロードされたもので、取得元がない`);
    }
    const url = ImageSourceUrl(command.sourceUrl);
    if (command.fetched.kind === "notModified") {
      // 304 は送った ETag の URL についての答えなので、URL が変わっていれば application が古い ETag を付けている。
      if (url !== existing.source.url) {
        throw new Error(`画像 ${existing.id} の取得元が変わったのに、前の ETag で問い合わせた`);
      }
      return accepted([]);
    }
    const fetched = command.fetched;
    return await decide(() => {
      const image = toImage(existing.id, url, parseFetched(fetched), ops);
      this.#state = image;
      return {
        events: [
          {
            type: "ImageReplaced" as const,
            imageId: existing.id,
            previousStorageKey: existing.storageKey,
            image,
          },
        ],
      };
    });
  }
}

/** 取得した画像に新しいストレージのキーを振る。 */
function toImage(
  id: ImageId,
  url: ImageSourceUrl,
  { etag, ...file }: ParsedFetched,
  ops: ImageOperations,
): Image {
  return {
    id,
    storageKey: ops.newStorageKey(id, file.contentType),
    ...file,
    source: { url, etag },
  };
}

type ParsedFetched = ReturnType<typeof parseFetched>;

/** 取得した結果を value object に変える。取得元に無いか、画像として受け付けられなければ RuleViolation を投げる。 */
function parseFetched(fetched: FetchedSourceImage | SourceImageNotFound) {
  ensure(fetched.kind === "fetched", "取得元に画像がない");
  return {
    contentType: ImageContentType(fetched.contentType),
    dimensions: ImageDimensions({ width: fetched.width, height: fetched.height }),
    byteSize: ByteSize(fetched.byteSize),
    etag: fetched.etag === null ? null : ETag(fetched.etag),
  };
}
