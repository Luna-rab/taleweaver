import { randomUUID } from "node:crypto";

import { describe, expect, it } from "vitest";

import { ImageId } from "../../../value-objects/image-id.js";
import { StorageKey } from "../../../value-objects/storage-key.js";
import type { Decision } from "../../decision.js";
import type { FetchedSourceImage, RefreshSourceImage, RegisterSourceImage } from "../commands.js";
import type { Image } from "../entities/image.js";
import type { ImageEvent } from "../events.js";
import { ImageAggregate } from "../image-aggregate.js";
import type { ImageOperations } from "../operations.js";

const AT = new Date("2026-11-29T00:00:00Z");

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
  const register = () => run({ type: "RegisterSourceImage", fetched: fetched(), at: AT });
  return { images, run, register, refresh };
}

/** accepted の events を返す。rejected なら reason を載せて失敗させる。 */
function eventsOf(decision: Decision<ImageEvent>): readonly ImageEvent[] {
  if (decision.kind === "rejected") throw new Error(`rejected: ${decision.reason}`);
  return decision.events;
}

const types = (decision: Decision<ImageEvent>) => eventsOf(decision).map((e) => e.type);

describe("RegisterSourceImage", () => {
  it("取得した画像を ImageRegistered で登録し、ETag を取得元の情報として、at を登録した時刻として持つ", async () => {
    const { register } = store();
    const { image, decision } = await register();
    expect(types(decision)).toEqual(["ImageRegistered"]);
    expect(image).toMatchObject({
      version: 0,
      contentType: "image/jpeg",
      dimensions: { width: 500, height: 700 },
      source: { etag: '"etag-1"' },
      createdAt: AT,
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
        fetched: result,
        at: AT,
      });
      expect(decision).toEqual({ kind: "rejected", reason });
      expect(image).toBeNull();
    }
  });
});

describe("RefreshSourceImage", () => {
  it("304 ならイベントなし、取得し直せば新しいキーで ImageReplaced を出し、版は読んだときのまま", async () => {
    const { images, register, refresh } = store();
    const registered = { ...(await register()).image!, version: 3 };
    images.set(registered.id, registered);

    const unchanged = await refresh(registered.id, {
      type: "RefreshSourceImage",
      fetched: { kind: "notModified" },
    });
    expect(unchanged.decision).toEqual({ kind: "accepted", events: [] });
    expect(unchanged.image).toEqual(registered);

    const replaced = await refresh(registered.id, {
      type: "RefreshSourceImage",
      fetched: fetched({ etag: '"etag-2"' }),
    });
    expect(eventsOf(replaced.decision)).toMatchObject([
      { type: "ImageReplaced", previousStorageKey: registered.storageKey },
    ]);
    expect(replaced.image).toMatchObject({ id: registered.id, version: 3, createdAt: AT });
    expect(replaced.image.storageKey).not.toBe(registered.storageKey);
  });

  it("取得元から消えていたら拒否し、保存済みの画像を残す", async () => {
    const { register, refresh } = store();
    const registered = (await register()).image!;
    const { image, decision } = await refresh(registered.id, {
      type: "RefreshSourceImage",
      fetched: { kind: "notFound" },
    });
    expect(decision).toEqual({ kind: "rejected", reason: "取得元に画像がない" });
    expect(image).toEqual(registered);
  });

  it("アップロードされた画像は取得元がないので、問い合わせた結果を送ると例外を投げる", async () => {
    const { images, register, refresh } = store();
    const uploaded = { ...(await register()).image!, source: null };
    images.set(uploaded.id, uploaded);
    await expect(
      refresh(uploaded.id, { type: "RefreshSourceImage", fetched: { kind: "notModified" } }),
    ).rejects.toThrow("取得元がない");
  });

  it("保存されていない画像を load すると、例外を投げる", async () => {
    const { refresh } = store();
    await expect(
      refresh(ImageId(randomUUID()), {
        type: "RefreshSourceImage",
        fetched: { kind: "notModified" },
      }),
    ).rejects.toThrow("保存されていない");
  });
});
