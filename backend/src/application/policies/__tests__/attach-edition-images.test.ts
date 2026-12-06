import { randomUUID } from "node:crypto";

import { describe, expect, it } from "vitest";
import { z } from "zod";

import { CardAggregate } from "../../../domain/aggregates/card/card-aggregate.js";
import type { CardEditionSnapshot } from "../../../domain/aggregates/card/commands.js";
import type { Card } from "../../../domain/aggregates/card/entities/card.js";
import type { Image } from "../../../domain/aggregates/image/entities/image.js";
import { BoardId } from "../../../domain/value-objects/board-id.js";
import { CanvasId } from "../../../domain/value-objects/canvas-id.js";
import { CardEditionId } from "../../../domain/value-objects/card-edition-id.js";
import { CardId } from "../../../domain/value-objects/card-id.js";
import { CardSetId } from "../../../domain/value-objects/card-set-id.js";
import { ImageId } from "../../../domain/value-objects/image-id.js";
import { ImageSourcePath } from "../../../domain/value-objects/image-source-path.js";
import { StorageKey } from "../../../domain/value-objects/storage-key.js";
import type { Job, JobRequest } from "../../ports/job-queue.js";
import type { SourceImageDownload } from "../../ports/source-image-fetcher.js";
import type { Transaction } from "../../ports/unit-of-work.js";
import { type AttachEditionImagesPayload, attachEditionImages } from "../attach-edition-images.js";
import { ATTACH_EDITION_IMAGES } from "../subscriptions.js";

const silent = { info: () => {}, warn: () => {}, error: () => {} };
const REGISTERED_AT = new Date("2026-11-29T00:00:00Z");
const ids = {
  newBoardId: () => BoardId(randomUUID()),
  newCanvasId: () => CanvasId(randomUUID()),
  newCardId: () => CardId(randomUUID()),
  newCardEditionId: () => CardEditionId(randomUUID()),
  newCardSetId: () => CardSetId(randomUUID()),
  newImageId: () => ImageId(randomUUID()),
};

function edition(sourceId: string): CardEditionSnapshot {
  return {
    setSourceId: "set-1",
    collectorNumber: "001",
    rarity: 1,
    isDefault: false,
    front: {
      sourceId,
      slug: `${sourceId}-slug`,
      illustrator: null,
      collaborators: [],
      flavor: null,
      imageSourcePath: `/cards/images/${sourceId}.jpg`,
      sourceUpdatedAt: new Date("2026-01-01T00:00:00Z"),
    },
    back: null,
  };
}

/** エディション ed-1・ed-2・ed-3 を持つカード。ed-2 は取り下げ、ed-3 の面には画像がある。 */
async function card(): Promise<Card> {
  const ops = {
    findByFrontSourceId: async () => null,
    findByFrontSlug: async () => null,
    isInCurrentFetch: async () => false,
    findCardIdsByFaceKeys: async () => [],
    findSetIdBySourceId: async () => CardSetId(randomUUID()),
    ...ids,
  };
  const command = {
    type: "SyncCard",
    syncedAt: new Date("2026-11-28T00:00:00Z"),
    snapshot: {
      front: {
        sourceId: "AbC123",
        slug: "some-card",
        name: "Some Card",
        elements: ["NORM"],
        classes: [],
        types: ["ACTION"],
        subtypes: [],
        cost: { type: "memory", value: 1 },
        level: null,
        life: null,
        power: null,
        durability: null,
        speed: null,
        effect: null,
        effectRaw: null,
        sourceUpdatedAt: new Date("2026-01-01T00:00:00Z"),
      },
      back: null,
      legality: {},
      rulings: [],
      references: [],
      editions: ["ed-1", "ed-2", "ed-3"].map(edition),
    },
  } as const;
  const decision = await CardAggregate.execute(command, ops);
  if (decision.kind === "rejected") throw new Error(`rejected: ${decision.reason}`);
  const { state } = decision.aggregate;
  const bySource = (s: string) => state.editions.find((e) => e.front.sourceId === s)!;
  return {
    ...state,
    version: 1,
    editions: state.editions.map((e) =>
      e === bySource("ed-2")
        ? { ...e, withdrawnAt: new Date("2026-11-01T00:00:00Z") }
        : e === bySource("ed-3")
          ? { ...e, front: { ...e.front, imageId: ImageId(randomUUID()) } }
          : e,
    ),
  };
}

/**
 * メモリ上の DB・取得元・ストレージで、ポリシーを 1 回動かす。
 * カードの save は repository と同じく、版が合わなければ失敗し、合えば版を 1 上げる。
 */
async function run(
  /** DB から読んだ payload にあたる。形の合わない値も渡せるよう unknown にする。 */
  payload: (c: Card) => AttachEditionImagesPayload | Readonly<Record<string, unknown>>,
  download: SourceImageDownload,
  prepare: (c: Card) => Card = (c) => c,
  /** 取得している間に、別の仕事がカードを書き換えたことにする。 */
  whileFetching: (c: Card) => Card = (c) => c,
) {
  const initial = prepare(await card());
  const cards = new Map([[initial.id, initial]]);
  const images: Image[] = [];
  const published: string[] = [];
  const enqueued: JobRequest[] = [];
  const fetched: string[] = [];
  const stored: string[] = [];
  const tx = {
    cards: {
      findById: async (id: string) => cards.get(id as CardId) ?? null,
      save: async (c: Card) => {
        if (cards.get(c.id)?.version !== c.version) throw new Error(`版が合わない: ${c.id}`);
        cards.set(c.id, { ...c, version: c.version + 1 });
      },
    },
    images: { save: async (i: Image) => void images.push(i) },
    jobs: { enqueue: async (jobs: readonly JobRequest[]) => void enqueued.push(...jobs) },
  } as unknown as Transaction;
  const logger = {
    ...silent,
    info: (message: string, details?: Record<string, unknown>) => {
      if (message === "イベント") published.push((details!.event as { type: string }).type);
    },
  };
  const handler = attachEditionImages({
    now: () => REGISTERED_AT,
    unitOfWork: { run: (work) => work(tx) },
    fetcher: {
      fetch: async (path) => {
        fetched.push(path);
        const current = cards.get(initial.id)!;
        const changed = whileFetching(current);
        if (changed !== current)
          cards.set(initial.id, { ...changed, version: current.version + 1 });
        return download;
      },
    },
    storage: { put: async (key) => void stored.push(key), delete: async () => {} },
    ids,
    newStorageKey: (id) => StorageKey(`${id}/${randomUUID()}.jpg`),
    logger,
  });
  const job: Job = {
    id: "job",
    kind: ATTACH_EDITION_IMAGES,
    payload: payload(initial),
    attempts: 1,
  };
  await handler(job);
  return { initial, card: cards.get(initial.id)!, images, published, enqueued, fetched, stored };
}

const ok: SourceImageDownload = {
  result: {
    kind: "fetched",
    contentType: "image/jpeg",
    width: 500,
    height: 700,
    byteSize: 3,
    etag: null,
  },
  bytes: new Uint8Array([1, 2, 3]),
};

describe("attachEditionImages", () => {
  it("editionId が null なら、取り下げておらず画像のない面だけを取得して結び付ける", async () => {
    const r = await run((c) => ({ cardId: c.id, editionId: null }), ok);
    expect(r.fetched).toEqual(["/cards/images/ed-1.jpg"]);
    expect(r.stored).toEqual([r.images[0]!.storageKey]);
    expect(r.images[0]!.createdAt).toEqual(REGISTERED_AT);
    expect(r.published).toEqual(["ImageRegistered", "CardEditionImageAttached"]);
    expect(r.enqueued).toEqual([]);
    const ed1 = r.card.editions.find((e) => e.front.sourceId === "ed-1")!;
    expect(ed1.front.imageId).toBe(r.images[0]!.id);
  });

  it("editionId があれば、そのエディションだけを見る。画像があれば何もしない", async () => {
    const r = await run(
      (c) => ({
        cardId: c.id,
        editionId: c.editions.find((e) => e.front.sourceId === "ed-3")!.id,
      }),
      ok,
    );
    expect(r.fetched).toEqual([]);
    expect(r.card).toBe(r.initial);
  });

  it("取得元が 404 なら、画像も結び付けも保存しない", async () => {
    const r = await run((c) => ({ cardId: c.id, editionId: null }), {
      result: { kind: "notFound" },
    });
    expect(r.fetched).toEqual(["/cards/images/ed-1.jpg"]);
    expect([r.images, r.stored, r.published]).toEqual([[], [], []]);
    expect(r.card).toBe(r.initial);
  });

  it("画像のない面が 2 つあれば、面ごとにカードを読み直し、両方を結び付ける", async () => {
    const r = await run(
      (c) => ({ cardId: c.id, editionId: null }),
      ok,
      (c) => ({
        ...c,
        editions: c.editions.map((e) => ({ ...e, front: { ...e.front, imageId: null } })),
      }),
    );
    expect(r.fetched.toSorted()).toEqual(["/cards/images/ed-1.jpg", "/cards/images/ed-3.jpg"]);
    expect(r.card.version).toBe(r.initial.version + 2);
    const attached = r.card.editions.filter((e) => e.withdrawnAt === null);
    expect(attached.map((e) => e.front.imageId).toSorted()).toEqual(
      r.images.map((i) => i.id).toSorted(),
    );
  });

  it("両面のエディションでは、表と裏のうち画像のない面をそれぞれ取得して結び付ける", async () => {
    const r = await run(
      (c) => ({ cardId: c.id, editionId: null }),
      ok,
      (c) => ({
        ...c,
        back: c.front,
        editions: c.editions.map((e) => ({
          ...e,
          back: {
            ...e.front,
            imageSourcePath: ImageSourcePath(`/cards/images/${e.front.sourceId}-back.jpg`),
            imageId: null,
          },
        })),
      }),
    );
    expect(r.fetched.toSorted()).toEqual([
      "/cards/images/ed-1-back.jpg",
      "/cards/images/ed-1.jpg",
      "/cards/images/ed-3-back.jpg",
    ]);
    const bySource = (s: string) => r.card.editions.find((e) => e.front.sourceId === s)!;
    const attached = [bySource("ed-1").front, bySource("ed-1").back!, bySource("ed-3").back!];
    expect(attached.map((f) => f.imageId).toSorted()).toEqual(r.images.map((i) => i.id).toSorted());
  });

  it("仕事が指すカードがなければ、例外を投げて後で試し直させる", async () => {
    await expect(
      run(() => ({ cardId: CardId(randomUUID()), editionId: null }), ok),
    ).rejects.toThrow("カードがない");
  });

  it.each([
    ["cardId が UUID でない", { cardId: "not-a-uuid", editionId: null }],
    ["editionId がない", { cardId: randomUUID() }],
  ])("payload の %s なら、例外を投げて仕事を失敗させる", async (_, payload) => {
    await expect(run(() => payload, ok)).rejects.toBeInstanceOf(z.ZodError);
  });

  it("取得している間に別の仕事が先に結び付けていれば、画像も結び付けも保存しない", async () => {
    const other = ImageId(randomUUID());
    const r = await run(
      (c) => ({ cardId: c.id, editionId: null }),
      ok,
      undefined,
      (c) => ({
        ...c,
        editions: c.editions.map((e) =>
          e.front.sourceId === "ed-1" ? { ...e, front: { ...e.front, imageId: other } } : e,
        ),
      }),
    );
    expect(r.fetched).toEqual(["/cards/images/ed-1.jpg"]);
    expect([r.images, r.published]).toEqual([[], []]);
    expect(r.card.editions.find((e) => e.front.sourceId === "ed-1")!.front.imageId).toBe(other);
  });
});
