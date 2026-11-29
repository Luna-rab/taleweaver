import { randomUUID } from "node:crypto";

import { describe, expect, it } from "vitest";

import { ImageId } from "../../value-objects/image-id.js";
import { StorageKey } from "../../value-objects/storage-key.js";
import type { Decision } from "../decision.js";
import type { FetchedSourceImage, RefreshSourceImage, RegisterSourceImage } from "./commands.js";
import type { Image } from "./entities/image.js";
import type { ImageEvent } from "./events.js";
import { ImageAggregate } from "./image-aggregate.js";
import type { ImageOperations } from "./operations.js";

const SOURCE_URL = "https://api.gatcg.com/cards/images/Wa5g8PP0Q1.jpg";

function fetched(overrides: Partial<FetchedSourceImage> = {}): FetchedSourceImage {
  return {
    kind: "fetched",
    contentType: "image/jpeg",
    width: 500,
    height: 700,
    byteSize: 138293,
    etag: '"etag-1"',
    ...overrides,
  };
}

/** メモリ上の repository。application と同じく、accepted の events が空でなければ保存する。 */
function store() {
  const images = new Map<string, Image>();
  const ops: ImageOperations = {
    findById: async (id) => images.get(id) ?? null,
    newImageId: () => ImageId(randomUUID()),
    newStorageKey: (id) => StorageKey(`images/${id}/${randomUUID()}`),
  };
  /** 登録した画像の状態を返す。拒否したら image は null。 */
  const run = async (command: RegisterSourceImage) => {
    const decision = await ImageAggregate.execute(command, ops);
    if (decision.kind === "rejected") return { image: null, decision };
    const { state } = decision.aggregate;
    images.set(state.id, state);
    return { image: state, decision };
  };
  /** 保存済みの画像を load で読み、問い合わせた結果を送る。image は処理した後の集約の状態。 */
  const refresh = async (imageId: ImageId, command: RefreshSourceImage) => {
    const image = await ImageAggregate.load(imageId, ops);
    const decision = await image.execute(command);
    if (decision.kind === "accepted" && decision.events.length > 0) {
      images.set(image.state.id, image.state);
    }
    return { image: image.state, decision };
  };
  const register = () =>
    run({ type: "RegisterSourceImage", sourceUrl: SOURCE_URL, fetched: fetched() });
  return { run, register, refresh };
}

/** accepted の events を返す。rejected なら reason を載せて失敗させる。 */
function eventsOf(decision: Decision<ImageEvent>): readonly ImageEvent[] {
  if (decision.kind === "rejected") throw new Error(`rejected: ${decision.reason}`);
  return decision.events;
}

const types = (decision: Decision<ImageEvent>) => eventsOf(decision).map((e) => e.type);

describe("RegisterSourceImage", () => {
  it("取得した画像を ImageRegistered で登録し、ETag を取得元の情報として持つ", async () => {
    const { register } = store();
    const { image, decision } = await register();
    expect(types(decision)).toEqual(["ImageRegistered"]);
    expect(image).toMatchObject({
      contentType: "image/jpeg",
      dimensions: { width: 500, height: 700 },
      source: { url: SOURCE_URL, etag: '"etag-1"' },
    });
    expect(image).not.toHaveProperty("etag");
  });

  it("取得元に無いか、画像でなければ rejected にし、画像を作らない", async () => {
    const { run } = store();
    for (const [result, reason] of [
      [{ kind: "notFound" as const }, "取得元に画像がない"],
      [fetched({ contentType: "text/html" }), "画像ではない: text/html"],
    ] as const) {
      const { image, decision } = await run({
        type: "RegisterSourceImage",
        sourceUrl: SOURCE_URL,
        fetched: result,
      });
      expect(decision).toEqual({ kind: "rejected", reason });
      expect(image).toBeNull();
    }
  });
});

describe("RefreshSourceImage", () => {
  it("304 ならイベントなし、取得し直せば新しいキーで ImageReplaced を出す", async () => {
    const { register, refresh } = store();
    const registered = (await register()).image!;

    const unchanged = await refresh(registered.id, {
      type: "RefreshSourceImage",
      sourceUrl: SOURCE_URL,
      fetched: { kind: "notModified" },
    });
    expect(unchanged.decision).toEqual({ kind: "accepted", events: [] });
    expect(unchanged.image).toEqual(registered);

    const replaced = await refresh(registered.id, {
      type: "RefreshSourceImage",
      sourceUrl: SOURCE_URL,
      fetched: fetched({ etag: '"etag-2"' }),
    });
    expect(eventsOf(replaced.decision)).toMatchObject([
      { type: "ImageReplaced", previousStorageKey: registered.storageKey },
    ]);
    expect(replaced.image.id).toBe(registered.id);
    expect(replaced.image.storageKey).not.toBe(registered.storageKey);
  });

  it("取得元から消えていたら拒否し、保存済みの画像を残す", async () => {
    const { register, refresh } = store();
    const registered = (await register()).image!;
    const { image, decision } = await refresh(registered.id, {
      type: "RefreshSourceImage",
      sourceUrl: SOURCE_URL,
      fetched: { kind: "notFound" },
    });
    expect(decision).toEqual({ kind: "rejected", reason: "取得元に画像がない" });
    expect(image).toEqual(registered);
  });

  it("SOURCE_URL が変わったのに 304 を送ると、拒否ではなく例外を投げる", async () => {
    const { register, refresh } = store();
    const registered = (await register()).image!;
    await expect(
      refresh(registered.id, {
        type: "RefreshSourceImage",
        sourceUrl: `${SOURCE_URL}?moved`,
        fetched: { kind: "notModified" },
      }),
    ).rejects.toThrow("前の ETag");
  });

  it("保存されていない画像を load すると、例外を投げる", async () => {
    const { refresh } = store();
    await expect(
      refresh(ImageId(randomUUID()), {
        type: "RefreshSourceImage",
        sourceUrl: SOURCE_URL,
        fetched: { kind: "notModified" },
      }),
    ).rejects.toThrow("保存されていない");
  });
});
