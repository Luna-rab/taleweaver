import { randomUUIDv7 } from "node:crypto";

import { type SQL, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { CardAggregate } from "../../../../domain/aggregates/card/card-aggregate.js";
import type {
  CardEditionSnapshot,
  CardFaceSnapshot,
  CardSnapshot,
} from "../../../../domain/aggregates/card/commands.js";
import type { Card } from "../../../../domain/aggregates/card/entities/card.js";
import type { CardAndEditionFaceKeys } from "../../../../domain/aggregates/card/operations.js";
import { ImageAggregate } from "../../../../domain/aggregates/image/image-aggregate.js";
import { OptimisticLockError } from "../../../../domain/ports/optimistic-lock-error.js";
import { UniqueKeyConflictError } from "../../../../domain/ports/unique-key-conflict-error.js";
import { CalendarDate } from "../../../../domain/value-objects/calendar-date.js";
import { CardEditionFaceSlug } from "../../../../domain/value-objects/card-edition-face-slug.js";
import { CardEditionFaceSourceId } from "../../../../domain/value-objects/card-edition-face-source-id.js";
import { CardFaceSlug } from "../../../../domain/value-objects/card-face-slug.js";
import { CardFaceSourceId } from "../../../../domain/value-objects/card-face-source-id.js";
import { CardId } from "../../../../domain/value-objects/card-id.js";
import { CardSetId } from "../../../../domain/value-objects/card-set-id.js";
import { CardSetLanguage } from "../../../../domain/value-objects/card-set-language.js";
import { CardSetName } from "../../../../domain/value-objects/card-set-name.js";
import { CardSetPrefix } from "../../../../domain/value-objects/card-set-prefix.js";
import { CardSetSourceId } from "../../../../domain/value-objects/card-set-source-id.js";
import { FaceSide } from "../../../../domain/value-objects/face-side.js";
import { ImageId } from "../../../../domain/value-objects/image-id.js";
import { Legality } from "../../../../domain/value-objects/legality.js";
import { StorageKey } from "../../../../domain/value-objects/storage-key.js";
import { UuidV7IdGenerator } from "../../../id-generator.js";
import { createTestDatabase, type TestDatabase } from "../../__tests__/helpers/test-database.js";
import { CorruptRowError } from "../../rows/corrupt-row.js";
import { DrizzleUnitOfWork } from "../../unit-of-work.js";

const SET_SOURCE_ID = "set-1";
const SYNCED_AT = new Date("2026-11-28T00:00:00Z");
const ids = new UuidV7IdGenerator();
const UPDATED_AT = new Date("2026-01-01T00:00:00Z");

let database: TestDatabase;
let uow: DrizzleUnitOfWork;

beforeAll(async () => {
  database = await createTestDatabase();
  uow = new DrizzleUnitOfWork(database.db);
  // エディションはセットを参照するので、先にセットを置く。
  await uow.run((tx) =>
    tx.cardSets.save({
      id: CardSetId(randomUUIDv7()),
      version: 0,
      sourceId: CardSetSourceId(SET_SOURCE_ID),
      prefix: CardSetPrefix("SET1"),
      name: CardSetName("Test Set"),
      language: CardSetLanguage("EN"),
      releaseDate: CalendarDate("2026-01-02"),
      sourceUpdatedAt: UPDATED_AT,
    }),
  );
});

afterAll(async () => {
  await database.drop();
});

/** テストごとに別の sourceId と slug を振る。面の sourceId と slug は DB 全体で一意なため。 */
function unique(name: string): string {
  return `${name}-${randomUUIDv7().slice(-12)}`;
}

function face(overrides: Partial<CardFaceSnapshot> = {}): CardFaceSnapshot {
  return {
    sourceId: unique("face"),
    slug: unique("face-slug"),
    name: "Lorraine, Blademaster",
    elements: ["NORM"],
    classes: ["WARRIOR"],
    types: ["CHAMPION"],
    subtypes: ["HUMAN"],
    cost: { type: "memory", value: 2 },
    level: 2,
    life: 22,
    power: null,
    durability: null,
    speed: null,
    effect: "**On Enter**: draw a card.",
    effectRaw: "On Enter: draw a card.",
    sourceUpdatedAt: UPDATED_AT,
    ...overrides,
  };
}

function editionFace() {
  return {
    sourceId: unique("ed"),
    slug: unique("ed-slug"),
    illustrator: "someone",
    collaborators: ["helper"],
    flavor: "A flavor.",
    imageSourcePath: `/cards/images/${unique("img")}.jpg`,
    sourceUpdatedAt: UPDATED_AT,
  };
}

function edition(overrides: Partial<CardEditionSnapshot> = {}): CardEditionSnapshot {
  return {
    setSourceId: SET_SOURCE_ID,
    collectorNumber: "001",
    rarity: 1,
    isDefault: false,
    front: editionFace(),
    back: null,
    ...overrides,
  };
}

function snapshot(overrides: Partial<CardSnapshot> = {}): CardSnapshot {
  return {
    front: face(),
    back: null,
    legality: {},
    rulings: [],
    references: [],
    editions: [edition({ isDefault: true })],
    ...overrides,
  };
}

function find(keys: CardAndEditionFaceKeys): Promise<readonly CardId[]> {
  return uow.run((tx) => tx.cards.findIdsByFaceKeys(keys));
}

const NONE = { sourceIds: [], slugs: [] } as const;

/** 同期のユースケースと同じく、DB の repository を ops にして SyncCard を送り、変わっていれば保存する。 */
async function sync(s: CardSnapshot): Promise<Card> {
  return await uow.run(async (tx) => {
    const decision = await CardAggregate.execute(
      { type: "SyncCard", snapshot: s, syncedAt: SYNCED_AT },
      {
        findByFrontSourceId: (id) => tx.cards.findByFrontSourceId(id),
        findByFrontSlug: (slug) => tx.cards.findByFrontSlug(slug),
        isInCurrentFetch: async () => true,
        findCardIdsByFaceKeys: (keys) => tx.cards.findIdsByFaceKeys(keys),
        findSetIdBySourceId: (id) => tx.cardSets.findIdBySourceId(id),
        newCardId: () => ids.newCardId(),
        newCardEditionId: () => ids.newCardEditionId(),
      },
    );
    if (decision.kind === "rejected") throw new Error(`rejected: ${decision.reason}`);
    if (decision.events.length > 0) await tx.cards.save(decision.aggregate.state);
    return decision.aggregate.state;
  });
}

/** エディションの並び順は repository が約束しないので、集約の load と同じく表の面の sourceId で並べる。 */
function sorted(card: Card | null): Card | null {
  if (card === null) return null;
  return {
    ...card,
    editions: card.editions.toSorted((a, b) =>
      a.front.sourceId < b.front.sourceId ? -1 : a.front.sourceId > b.front.sourceId ? 1 : 0,
    ),
  };
}

describe("DrizzleCardRepository", () => {
  it("両面のカードを版 1 で追加し、id・表の sourceId・表の slug で同じカードを読める", async () => {
    const back = face({
      name: "Lorraine, Awakened",
      types: ["ACTION"],
      classes: [],
      subtypes: [],
      cost: { type: "reserve", value: "X" },
      level: null,
      life: null,
      speed: "fast",
      effect: null,
      effectRaw: null,
    });
    const card = await sync(
      snapshot({
        back,
        legality: { STANDARD: 1 },
        rulings: [
          { title: "Second", addedOn: "2025-02-01", description: "A later ruling." },
          { title: null, addedOn: "2025-01-01", description: "An earlier ruling." },
        ],
        references: [
          { kind: "SUMMON", targetSlug: "baby-slime" },
          { kind: "TOKEN", targetSlug: "ash" },
        ],
        editions: [
          edition({ isDefault: true, front: editionFace(), back: editionFace() }),
          edition({
            collectorNumber: "001A",
            rarity: 6,
            front: editionFace(),
            back: editionFace(),
          }),
        ],
      }),
    );

    const saved = sorted({ ...card, version: 1 });
    expect(sorted(await uow.run((tx) => tx.cards.findById(card.id)))).toEqual(saved);
    expect(
      sorted(await uow.run((tx) => tx.cards.findByFrontSourceId(card.front.sourceId))),
    ).toEqual(saved);
    expect(sorted(await uow.run((tx) => tx.cards.findByFrontSlug(card.front.slug)))).toEqual(saved);
  });

  it("裏の面の sourceId と slug では、カードを引かない", async () => {
    const card = await sync(
      snapshot({
        back: face({ types: ["ACTION"], level: null, life: null }),
        editions: [edition({ isDefault: true, back: editionFace() })],
      }),
    );
    const back = card.back!;
    expect(await uow.run((tx) => tx.cards.findByFrontSourceId(back.sourceId))).toBeNull();
    expect(await uow.run((tx) => tx.cards.findByFrontSlug(back.slug))).toBeNull();
  });

  it("findIdsByFaceKeys は、どれかの sourceId か slug を表裏どちらかの面に持つカードの id を返す", async () => {
    const card = await sync(
      snapshot({
        back: face({ types: ["ACTION"], level: null, life: null }),
        editions: [edition({ isDefault: true, back: editionFace() })],
      }),
    );
    const other = await sync(snapshot());
    const ed = card.editions[0]!;

    expect(
      await find({
        cardFaces: { sourceIds: [card.back!.sourceId], slugs: [] },
        editionFaces: NONE,
      }),
    ).toEqual([card.id]);
    expect(
      await find({ cardFaces: NONE, editionFaces: { sourceIds: [], slugs: [ed.back!.slug] } }),
    ).toEqual([card.id]);
    expect(
      (
        await find({
          cardFaces: { sourceIds: [other.front.sourceId], slugs: [card.front.slug] },
          editionFaces: NONE,
        })
      ).toSorted(),
    ).toEqual([card.id, other.id].toSorted());
  });

  it("findIdsByFaceKeys は、カードの面の値をエディションの面と比べず、エディションの面の値をカードの面と比べない", async () => {
    const card = await sync(snapshot());
    const ed = card.editions[0]!.front;

    // 取得元では、同じ文字列がカードの面とエディションの面で別のものを指すことがある。
    expect(
      await find({
        cardFaces: { sourceIds: [CardFaceSourceId(ed.sourceId)], slugs: [CardFaceSlug(ed.slug)] },
        editionFaces: NONE,
      }),
    ).toEqual([]);
    expect(
      await find({
        cardFaces: NONE,
        editionFaces: {
          sourceIds: [CardEditionFaceSourceId(card.front.sourceId)],
          slugs: [CardEditionFaceSlug(card.front.slug)],
        },
      }),
    ).toEqual([]);
  });

  it("コストのないカードと、数値のコストのカードを、そのコストで読める", async () => {
    const none = await sync(
      snapshot({
        front: face({ types: ["ITEM"], level: null, life: null, cost: { type: "none" } }),
      }),
    );
    const zero = await sync(
      snapshot({
        front: face({
          types: ["ACTION"],
          level: null,
          life: null,
          cost: { type: "reserve", value: 0 },
        }),
      }),
    );
    expect((await uow.run((tx) => tx.cards.findById(none.id)))?.front.characteristics.cost).toEqual(
      {
        type: "none",
      },
    );
    expect((await uow.run((tx) => tx.cards.findById(zero.id)))?.front.characteristics.cost).toEqual(
      {
        type: "reserve",
        value: 0,
      },
    );
  });

  it("アリアコストの Unlockable のカードを読め、同期し直しても保存しない", async () => {
    const s = snapshot({
      front: face({
        types: ["UNLOCKABLE", "ACTION"],
        level: null,
        life: null,
        cost: { type: "aria", value: 4 },
        speed: "fast",
      }),
    });
    const saved = await sync(s);
    await sync(s);

    expect(await uow.run((tx) => tx.cards.findById(saved.id))).toMatchObject({
      version: 1,
      front: {
        characteristics: { types: ["UNLOCKABLE", "ACTION"], cost: { type: "aria", value: 4 } },
      },
    });
  });

  it.each<[string, (card: Card) => SQL]>([
    [
      "業務の規則に合わない値（レアリティ 0）",
      (card) => sql`UPDATE card_editions SET rarity = 0 WHERE card_id = ${card.id}`,
    ],
    [
      "列どうしが食い違う値（X コストなのに数値がある）",
      (card) =>
        sql`UPDATE card_faces SET cost_value = 3, cost_is_x = true WHERE card_id = ${card.id}`,
    ],
    [
      "表の面の行がない",
      (card) => sql`DELETE FROM card_faces WHERE card_id = ${card.id} AND side = 'front'`,
    ],
    [
      "エディションの表の面の行がない",
      (card) =>
        sql`DELETE FROM card_edition_faces WHERE edition_id = ${card.editions[0]!.id} AND side = 'front'`,
    ],
  ])("%sを読むと CorruptRowError を投げる", async (_, corrupt) => {
    const card = await sync(snapshot());
    await database.db.execute(corrupt(card));
    await expect(uow.run((tx) => tx.cards.findById(card.id))).rejects.toBeInstanceOf(
      CorruptRowError,
    );
  });

  // 集約は読んだカードと取得元の値を isDeepStrictEqual で比べる。読んだ値にキーが余ったり型が違ったりすると、
  // 同期のたびにすべてのカードを書き直す。
  it("同じスナップショットで同期し直すと、読んだカードが取得元の値と一致するので保存しない", async () => {
    const s = snapshot({
      front: face({
        types: ["ACTION"],
        level: null,
        life: null,
        cost: { type: "reserve", value: "X" },
        speed: "fast",
        effect: null,
        effectRaw: null,
      }),
      back: face(),
      legality: { STANDARD: 0, LIMITED: 3 },
      rulings: [
        { title: "Errata", addedOn: "2026-01-02", description: "first" },
        { title: null, addedOn: "2026-01-03", description: "second" },
      ],
      references: [{ kind: "TOKEN", targetSlug: unique("token") }],
      editions: [
        edition({ isDefault: true, back: editionFace() }),
        edition({
          collectorNumber: "002",
          front: { ...editionFace(), illustrator: null, flavor: null, collaborators: [] },
          back: editionFace(),
        }),
      ],
    });
    const first = await sync(s);
    await sync(s);
    expect((await uow.run((tx) => tx.cards.findById(first.id)))?.version).toBe(1);
  });

  it("無いカードは null を返す", async () => {
    expect(await uow.run((tx) => tx.cards.findById(CardId(randomUUIDv7())))).toBeNull();
    expect(
      await uow.run((tx) => tx.cards.findByFrontSourceId(CardFaceSourceId(unique("x")))),
    ).toBeNull();
    expect(await uow.run((tx) => tx.cards.findByFrontSlug(CardFaceSlug(unique("x"))))).toBeNull();
  });

  it("書き換えると版を 1 上げ、消えた裁定と参照の行を消し、既定のエディションを別のエディションに移せる", async () => {
    const first = edition({ isDefault: true });
    const second = edition();
    const base = snapshot({
      rulings: [{ title: null, addedOn: "2025-01-01", description: "A ruling." }],
      references: [{ kind: "SUMMON", targetSlug: "baby-slime" }],
      editions: [first, second],
    });
    await sync(base);

    const changed = await sync({
      ...base,
      front: { ...base.front, effect: "**On Enter**: draw two cards." },
      rulings: [],
      references: [],
      editions: [
        { ...first, isDefault: false },
        { ...second, isDefault: true },
      ],
    });

    const stored = await uow.run((tx) => tx.cards.findById(changed.id));
    expect(sorted(stored)).toEqual(sorted({ ...changed, version: 2 }));
    expect(stored?.rulings).toEqual([]);
    expect(stored?.references).toEqual([]);
    expect(stored?.editions.find((e) => e.isDefault)?.front.sourceId).toBe(second.front.sourceId);
  });

  it("取得元から消えたエディションは、取り下げた時刻を付けて残す", async () => {
    const kept = edition({ isDefault: true });
    const dropped = edition();
    const base = snapshot({ editions: [kept, dropped] });
    await sync(base);
    const card = await sync({ ...base, editions: [kept] });

    const stored = await uow.run((tx) => tx.cards.findById(card.id));
    expect(stored?.editions.find((e) => e.front.sourceId === dropped.front.sourceId)).toMatchObject(
      {
        withdrawnAt: SYNCED_AT,
        isDefault: false,
      },
    );
  });

  it("既定のエディションがないカードも保存できる", async () => {
    const card = await sync(snapshot({ editions: [edition(), edition()] }));
    expect(sorted(await uow.run((tx) => tx.cards.findById(card.id)))).toEqual(
      sorted({ ...card, version: 1 }),
    );
  });

  it("エディションの面に結び付けた画像の id を読める", async () => {
    const card = await sync(snapshot());
    const imageId = await uow.run(async (tx) => {
      const registered = await ImageAggregate.execute(
        {
          type: "RegisterSourceImage",
          fetched: {
            kind: "fetched",
            contentType: "image/jpeg",
            width: 10,
            height: 14,
            byteSize: 100,
            etag: null,
          },
          at: new Date("2026-01-01T00:00:00Z"),
        },
        {
          findById: (id) => tx.images.findById(id),
          newImageId: () => ImageId(randomUUIDv7()),
          newStorageKey: (id) => StorageKey(`images/${id}`),
        },
      );
      if (registered.kind === "rejected") throw new Error(registered.reason);
      await tx.images.save(registered.aggregate.state);
      return registered.aggregate.state.id;
    });
    const editionId = card.editions[0]!.id;
    await uow.run(async (tx) => {
      const aggregate = await CardAggregate.load(card.id, tx.cards);
      aggregate.execute({
        type: "AttachEditionImage",
        editionId,
        side: FaceSide("front"),
        imageId,
      });
      await tx.cards.save(aggregate.state);
    });

    const stored = await uow.run((tx) => tx.cards.findById(card.id));
    expect(stored?.version).toBe(2);
    expect(stored?.editions[0]?.front.imageId).toBe(imageId);
  });

  it("古い版で書き換えると OptimisticLockError を投げ、カードを変えない", async () => {
    const card = await sync(snapshot());
    const saved = { ...card, version: 1 };
    await uow.run((tx) => tx.cards.save({ ...saved, withdrawnAt: SYNCED_AT }));

    await expect(
      uow.run((tx) => tx.cards.save({ ...saved, legality: Legality({ STANDARD: 0 }) })),
    ).rejects.toBeInstanceOf(OptimisticLockError);
    expect(await uow.run((tx) => tx.cards.findById(card.id))).toEqual({
      ...saved,
      version: 2,
      withdrawnAt: SYNCED_AT,
    });
  });

  it("表の面の slug がほかのカードと同じカードを新しく追加すると、UniqueKeyConflictError を投げる", async () => {
    const card = await sync(snapshot());
    const duplicate: Card = {
      ...card,
      id: CardId(randomUUIDv7()),
      version: 0,
      front: { ...card.front, sourceId: CardFaceSourceId(unique("other")) },
    };
    await expect(uow.run((tx) => tx.cards.save(duplicate))).rejects.toBeInstanceOf(
      UniqueKeyConflictError,
    );
  });

  it("listSourceKeys は、取り下げたカードも含めて表の面の sourceId と slug を返す", async () => {
    const active = await sync(snapshot());
    const withdrawn = await sync(snapshot());
    await uow.run(async (tx) => {
      const aggregate = await CardAggregate.load(withdrawn.id, tx.cards);
      aggregate.execute({ type: "WithdrawCard", withdrawnAt: SYNCED_AT });
      await tx.cards.save(aggregate.state);
    });

    const keys = await uow.run((tx) => tx.cards.listSourceKeys());
    expect(keys).toEqual(
      expect.arrayContaining([
        {
          id: active.id,
          frontSourceId: active.front.sourceId,
          frontSlug: active.front.slug,
          withdrawn: false,
        },
        {
          id: withdrawn.id,
          frontSourceId: withdrawn.front.sourceId,
          frontSlug: withdrawn.front.slug,
          withdrawn: true,
        },
      ]),
    );
  });
});
