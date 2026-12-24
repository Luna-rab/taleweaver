import { randomUUIDv7 } from "node:crypto";

import { type SQL, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type {
  CardFilter,
  CardSort,
  CardView,
} from "../../../../application/queries/catalog-queries.js";
import type { CardSet } from "../../../../domain/aggregates/card-set/entities/card-set.js";
import type { CardEdition } from "../../../../domain/aggregates/card/entities/card-edition.js";
import type { Card } from "../../../../domain/aggregates/card/entities/card.js";
import type { Image } from "../../../../domain/aggregates/image/entities/image.js";
import { CalendarDate } from "../../../../domain/value-objects/calendar-date.js";
import { CardEditionId } from "../../../../domain/value-objects/card-edition-id.js";
import { CardFaceSlug } from "../../../../domain/value-objects/card-face-slug.js";
import { CardId } from "../../../../domain/value-objects/card-id.js";
import { CardReference } from "../../../../domain/value-objects/card-reference.js";
import { Legality } from "../../../../domain/value-objects/legality.js";
import { Rarity } from "../../../../domain/value-objects/rarity.js";
import { ReferenceKind } from "../../../../domain/value-objects/reference-kind.js";
import { RulingDescription } from "../../../../domain/value-objects/ruling-description.js";
import { Ruling } from "../../../../domain/value-objects/ruling.js";
import {
  card as cardEntity,
  cardEdition,
  cardEditionFace,
  cardFace,
  cardSet,
  image,
} from "../../__tests__/helpers/entities.js";
import { createTestDatabase, type TestDatabase } from "../../__tests__/helpers/test-database.js";
import { CorruptRowError } from "../../rows/corrupt-row.js";
import { DrizzleUnitOfWork } from "../../unit-of-work.js";
import { DrizzleCatalogQueries } from "../catalog-queries.js";

const WITHDRAWN_AT = new Date("2026-11-28T00:00:00Z");

let database: TestDatabase;
let queries: DrizzleCatalogQueries;

let set: CardSet;
let picture: Image;

// 名前の順に並べると、取り下げた Aardvark が先頭に来る。一覧から外れることを確かめるため。
let aardvark: Card;
let alpha: Card;
let beta1: Card;
let beta2: Card;
let gamma: Card;
let delta: Card;

beforeAll(async () => {
  database = await createTestDatabase();
  const uow = new DrizzleUnitOfWork(database.db);
  queries = new DrizzleCatalogQueries(database.db);

  set = cardSet();
  picture = image();
  await uow.run((tx) => tx.cardSets.save(set));
  await uow.run((tx) => tx.images.save(picture));

  aardvark = card("Aardvark", {
    back: face("Aardvark Back"),
    editions: [edition({ isDefault: true, back: true })],
    withdrawnAt: WITHDRAWN_AT,
  });
  beta1 = card("Beta");
  beta2 = card("Beta");
  alpha = card("Alpha", {
    back: face("Alpha Back"),
    rulings: [ruling("first"), ruling("second")],
    // 裏の面の slug・取り下げたカード・行き先のない slug（取得元に実在する）を指す参照。
    references: [
      reference("TOKEN", "crystal-mastery"),
      reference("SUMMON", aardvark.back!.slug),
      reference("MASTERY", beta1.front.slug),
    ],
    editions: [
      edition({ isDefault: true, imageId: picture.id, back: true }),
      edition({ withdrawnAt: WITHDRAWN_AT, back: true }),
    ],
  });
  // 既定がなく、先に登録したエディションを取り下げている。
  gamma = card("Gamma", {
    editions: [edition({ withdrawnAt: WITHDRAWN_AT }), edition({}), edition({})],
  });
  // 既定がなく、すべて取り下げている。
  delta = card("Delta", {
    editions: [edition({ withdrawnAt: WITHDRAWN_AT }), edition({ withdrawnAt: WITHDRAWN_AT })],
  });
  for (const c of [aardvark, alpha, beta1, beta2, gamma, delta]) {
    await uow.run((tx) => tx.cards.save(c));
  }
});

afterAll(async () => {
  await database.drop();
});

function face(name: string) {
  return cardFace({
    name,
    classes: ["WARRIOR"],
    types: ["ALLY"],
    subtypes: ["HUMAN"],
    cost: { type: "reserve", value: "X" },
    life: 3,
    power: 2,
  });
}

function edition(o: {
  isDefault?: boolean;
  withdrawnAt?: Date;
  imageId?: Image["id"];
  back?: boolean;
}): CardEdition {
  return cardEdition({
    setId: set.id,
    isDefault: o.isDefault ?? false,
    withdrawnAt: o.withdrawnAt ?? null,
    front: cardEditionFace({ imageId: o.imageId ?? null }),
    back: o.back === true ? cardEditionFace() : null,
  });
}

function printed(
  rarity: number,
  illustrator: string | null,
  overrides: Partial<CardEdition> = {},
): CardEdition {
  return cardEdition({
    setId: set.id,
    rarity: Rarity(rarity),
    front: cardEditionFace({ illustrator }),
    ...overrides,
  });
}

function card(name: string, overrides: Partial<Card> = {}): Card {
  return cardEntity({
    front: face(name),
    legality: Legality({ STANDARD: 3 }),
    editions: [edition({ isDefault: true })],
    ...overrides,
  });
}

/** 壊すテストだけが使う画像。共有の picture を壊すと、ほかのテストが読む画像が変わる。 */
async function brokenImage(): Promise<Image> {
  const own = image();
  await new DrizzleUnitOfWork(database.db).run((tx) => tx.images.save(own));
  return own;
}

function ruling(description: string) {
  return Ruling({
    title: null,
    addedOn: CalendarDate("2026-01-02"),
    description: RulingDescription(description),
  });
}

function reference(kind: string, slug: string) {
  return CardReference({ kind: ReferenceKind(kind), targetSlug: CardFaceSlug(slug) });
}

/** id の順に並べる。randomUUIDv7 は同じミリ秒の中では作った順に並ばない。 */
function byId<T extends { id: string }>(xs: readonly T[]): T[] {
  return xs.toSorted((a, b) => (a.id < b.id ? -1 : 1));
}

/** name で探した最初のページのカードの id。 */
async function ids(name: string): Promise<CardId[]> {
  return (await queries.listCards({ limit: 10, offset: 0, name })).items.map((c) => c.id);
}

/** 保存したカードの、API が返す形。参照を持つのは alpha だけ。 */
function view(c: Card, defaultEdition: CardEdition): CardView {
  return {
    id: c.id,
    front: cardFaceView(c.front),
    back: c.back === null ? null : cardFaceView(c.back),
    legality: c.legality,
    rulings: c.rulings,
    // 種類と参照先の slug の順に並べ、slug をカードの id に直す。
    references:
      c === alpha
        ? [
            { kind: ReferenceKind("MASTERY"), targetCardId: beta1.id },
            { kind: ReferenceKind("SUMMON"), targetCardId: aardvark.id },
            { kind: ReferenceKind("TOKEN"), targetCardId: null },
          ]
        : [],
    defaultEdition: editionView(defaultEdition),
    editionIds: byId(c.editions.filter((e) => e.withdrawnAt === null)).map((e) => e.id),
  };
}

function cardFaceView(f: Card["front"]) {
  return { sourceId: f.sourceId, characteristics: f.characteristics };
}

function editionFaceView(f: CardEdition["front"]) {
  return {
    sourceId: f.sourceId,
    illustrator: f.illustrator,
    collaborators: f.collaborators,
    flavor: f.flavor,
    image:
      f.imageId === null
        ? null
        : {
            path: `/images/${picture.storageKey}`,
            width: picture.dimensions.width,
            height: picture.dimensions.height,
          },
  };
}

function editionView(e: CardEdition) {
  return {
    id: e.id,
    setId: e.setId,
    collectorNumber: e.collectorNumber,
    rarity: e.rarity,
    isDefault: e.isDefault,
    front: editionFaceView(e.front),
    back: e.back === null ? null : editionFaceView(e.back),
  };
}

describe("DrizzleCatalogQueries", () => {
  describe("listCards", () => {
    it("取り下げていないカードを、表の面の名前の順に、同じ名前なら id の順に返す。両面のカードも 1 枚と数える", async () => {
      const page = await queries.listCards({ limit: 10, offset: 0 });

      expect(page.total).toBe(5);
      expect(page.items.map((c) => c.id)).toEqual(
        [alpha, ...byId([beta1, beta2]), delta, gamma].map((c) => c.id),
      );
    });

    it("ページのカードそれぞれに、そのカードの面・裁定・参照・エディションだけを組み立てる", async () => {
      const page = await queries.listCards({ limit: 10, offset: 0 });
      const defaultOf = (c: Card) =>
        c.editions.find((e) => e.isDefault) ??
        byId(c.editions.filter((e) => e.withdrawnAt === null))[0] ??
        byId(c.editions)[0]!;

      expect(page.items).toEqual(
        [alpha, ...byId([beta1, beta2]), delta, gamma].map((c) => view(c, defaultOf(c))),
      );
    });

    it("limit と offset の分だけを返し、total は全体の数のまま", async () => {
      const page = await queries.listCards({ limit: 2, offset: 1 });

      expect(page).toMatchObject({ total: 5, limit: 2, offset: 1 });
      expect(page.items.map((c) => c.id)).toEqual(byId([beta1, beta2]).map((c) => c.id));
    });

    it("offset が総数を超えたら、空のページを返す", async () => {
      expect(await queries.listCards({ limit: 10, offset: 5 })).toEqual({
        items: [],
        total: 5,
        limit: 10,
        offset: 5,
      });
    });

    it("参照先の slug を、どちらかの面がその slug のカードの id に直す。行き先のない参照は null にする", async () => {
      const page = await queries.listCards({ limit: 1, offset: 0 });

      expect(page.items).toEqual([view(alpha, alpha.editions[0]!)]);
    });

    describe("name を渡すと", () => {
      it("名前が name を含むカードを、大文字と小文字を区別せずに返す。同じ名前は id の順", async () => {
        expect(await ids("bET")).toEqual(byId([beta1, beta2]).map((c) => c.id));
      });

      it("裏の面の名前でも探し、両面とも合うカードは 1 枚と数える。取り下げたカードは返さない", async () => {
        expect(await queries.listCards({ limit: 10, offset: 0, name: "alpha" })).toMatchObject({
          total: 1,
        });
        // Aardvark Back は取り下げたカードの裏の面
        expect(await ids("Back")).toEqual([alpha.id]);
      });

      it("名前の中の語に似ていれば、含まなくても返す", async () => {
        expect(await ids("Gammaa")).toEqual([gamma.id]);
      });

      it("% と _ を、どの文字にも合う記号として読まない", async () => {
        expect(await ids("%")).toEqual([]);
        // LIKE なら B_ta は Beta に合う。語の似かたは 0.4 で、閾値に届かない
        expect(await ids("B_ta")).toEqual([]);
      });

      it("total は合うカードの数で、limit と offset の分だけを返す", async () => {
        const page = await queries.listCards({ limit: 1, offset: 1, name: "beta" });

        expect(page).toMatchObject({ total: 2, limit: 1, offset: 1 });
        expect(page.items.map((c) => c.id)).toEqual([byId([beta1, beta2])[1]!.id]);
      });
    });
  });

  describe("findCard", () => {
    it("取り下げたカードも返す", async () => {
      expect(await queries.findCard(aardvark.id)).toEqual(view(aardvark, aardvark.editions[0]!));
    });

    it("既定がなければ、取り下げていないエディションのうち id の最も小さいものを返す", async () => {
      const [first] = byId(gamma.editions.filter((e) => e.withdrawnAt === null));

      expect(await queries.findCard(gamma.id)).toEqual(view(gamma, first!));
    });

    it("既定がなく、すべて取り下げていれば、id の最も小さいものを返し、editionIds は空にする", async () => {
      const found = await queries.findCard(delta.id);

      expect(found?.defaultEdition.id).toBe(byId(delta.editions)[0]!.id);
      expect(found?.editionIds).toEqual([]);
    });

    it("無いカードは null を返す", async () => {
      expect(await queries.findCard(CardId(randomUUIDv7()))).toBeNull();
    });

    // 一覧のテストの数が変わらないよう、取り下げたカードを壊す。
    it.each<[string, (c: Card) => SQL]>([
      [
        "業務の規則に合わない値（レアリティ 0）",
        (c) => sql`UPDATE card_editions SET rarity = 0 WHERE card_id = ${c.id}`,
      ],
      ["エディションの行がない", (c) => sql`DELETE FROM card_editions WHERE card_id = ${c.id}`],
      [
        "結び付けた画像の行が規則に合わない（幅 0）",
        (c) =>
          sql`UPDATE images SET width = 0 WHERE id = (SELECT image_id FROM card_edition_faces WHERE edition_id = ${c.editions[0]!.id} AND side = 'front')`,
      ],
    ])("%sを読むと CorruptRowError を投げる", async (_, corrupt) => {
      const broken = card("Broken", {
        editions: [edition({ isDefault: true, imageId: (await brokenImage()).id })],
        withdrawnAt: WITHDRAWN_AT,
      });
      await new DrizzleUnitOfWork(database.db).run((tx) => tx.cards.save(broken));
      await database.db.execute(corrupt(broken));

      await expect(queries.findCard(broken.id)).rejects.toBeInstanceOf(CorruptRowError);
    });
  });

  describe("findEdition", () => {
    it("取り下げたエディションも、裏の面とともに返す", async () => {
      const withdrawn = alpha.editions[1]!;

      expect(await queries.findEdition(withdrawn.id)).toEqual(editionView(withdrawn));
    });

    it("無いエディションは null を返す", async () => {
      expect(await queries.findEdition(CardEditionId(randomUUIDv7()))).toBeNull();
    });
  });

  describe("listSets", () => {
    it("発売日の順に返し、発売日が未定のセットは最後に置く", async () => {
      const unreleased = cardSet({ releaseDate: null });
      const older = cardSet({ releaseDate: CalendarDate("2025-06-01") });
      const uow = new DrizzleUnitOfWork(database.db);
      for (const s of [unreleased, older]) await uow.run((tx) => tx.cardSets.save(s));

      expect(await queries.listSets()).toEqual(
        [older, set, unreleased].map((s) => ({
          id: s.id,
          prefix: s.prefix,
          name: s.name,
          language: s.language,
          releaseDate: s.releaseDate,
        })),
      );
    });
  });
});

// 並べる順を確かめるには、含むカードと似ているだけのカードが要る。上のカードに足すと上の total が変わるので、DB を分ける。
describe("DrizzleCatalogQueries.listCards で name か text を渡したときの順", () => {
  let searchDb: TestDatabase;
  let searchQueries: DrizzleCatalogQueries;
  // "flame" を含む 2 枚と、含まないが似ている（word_similarity が 0.67）1 枚
  let zetaFlame: Card;
  let flame: Card;
  let flam: Card;

  beforeAll(async () => {
    searchDb = await createTestDatabase();
    const uow = new DrizzleUnitOfWork(searchDb.db);
    searchQueries = new DrizzleCatalogQueries(searchDb.db);
    await uow.run((tx) => tx.cardSets.save(set));
    zetaFlame = card("Zeta Flame");
    flame = card("Flame");
    flam = card("Flam");
    // 名前の順に並べると、"draw two cards" に近い順の逆になる
    const withEffects = [
      [
        "Amber Far",
        "Draw a card. If you control two or more allies, banish all cards in a graveyard.",
      ],
      ["Birch Near", "Each player draws two cards."],
      ["Cedar Exact", "Draw two cards."],
      ["Dune Exact", "You may draw two cards, then discard a card."],
      ["Elm None", "Destroy target ally."],
    ].map(([name, effectRaw]) => card(name!, { front: cardFace({ name: name!, effectRaw }) }));
    for (const c of [zetaFlame, flame, flam, card("Water"), ...withEffects]) {
      await uow.run((tx) => tx.cards.save(c));
    }
  });

  afterAll(async () => {
    await searchDb.drop();
  });

  it("名前が name を含むカードを先にし、含むもの同士は表の面の名前の順、その後に似ているだけのカードを置く", async () => {
    const page = await searchQueries.listCards({ limit: 10, offset: 0, name: "flame" });

    expect(page.total).toBe(3);
    expect(page.items.map((c) => c.id)).toEqual([flame.id, zetaFlame.id, flam.id]);
  });

  const names = async (query: CardFilter & { sort?: CardSort }) =>
    (await searchQueries.listCards({ limit: 10, offset: 0, ...query })).items.map(
      (c) => c.front.characteristics.name,
    );

  it("text だけなら、効果文の近さによらず sort の順に並べる", async () => {
    expect(await names({ text: "draw two cards" })).toEqual([
      "Amber Far",
      "Birch Near",
      "Cedar Exact",
      "Dune Exact",
    ]);
    expect(await names({ text: "draw two cards", sort: "nameDesc" })).toEqual([
      "Dune Exact",
      "Cedar Exact",
      "Birch Near",
      "Amber Far",
    ]);
  });

  it("name と text を渡すと、名前の近さを先に比べる", async () => {
    expect(await names({ text: "draw two cards", name: "dune exact" })).toEqual([
      "Dune Exact",
      "Cedar Exact",
    ]);
  });

  it("name があれば、sort を渡しても似ている順のまま並べる", async () => {
    expect(await names({ name: "flame", sort: "nameDesc" })).toEqual([
      "Flame",
      "Zeta Flame",
      "Flam",
    ]);
  });
});

describe("DrizzleCatalogQueries.listCards の sort", () => {
  let sortDb: TestDatabase;
  let sortQueries: DrizzleCatalogQueries;

  beforeAll(async () => {
    sortDb = await createTestDatabase();
    const uow = new DrizzleUnitOfWork(sortDb.db);
    sortQueries = new DrizzleCatalogQueries(sortDb.db);
    await uow.run((tx) => tx.cardSets.save(set));
    // 名前の順に並べると、コストの順と合わない
    const costs = [
      ["A none", { type: "none" }],
      ["B reserve X", { type: "reserve", value: "X" }],
      ["C reserve 10", { type: "reserve", value: 10 }],
      ["D reserve 2", { type: "reserve", value: 2 }],
      ["E reserve 2", { type: "reserve", value: 2 }],
      ["F aria 3", { type: "aria", value: 3 }],
      ["G memory 1", { type: "memory", value: 1 }],
      ["H memory 0", { type: "memory", value: 0 }],
    ] as const;
    for (const [name, cost] of costs) {
      await uow.run((tx) => tx.cards.save(card(name, { front: cardFace({ name, cost }) })));
    }
  });

  afterAll(async () => {
    await sortDb.drop();
  });

  it.each<[CardSort, string[]]>([
    ["nameAsc", ["A", "B", "C", "D", "E", "F", "G", "H"]],
    ["nameDesc", ["H", "G", "F", "E", "D", "C", "B", "A"]],
    ["costAsc", ["H", "G", "F", "D", "E", "C", "B", "A"]],
    ["costDesc", ["G", "H", "F", "C", "D", "E", "B", "A"]],
  ])("%s で並べる", async (sort, initials) => {
    const page = await sortQueries.listCards({ limit: 10, offset: 0, sort });

    expect(page.items.map((c) => c.front.characteristics.name[0])).toEqual(initials);
  });
});

// 返す値を全部確かめるので、ほかのテストのカードが混ざらないよう DB を分ける。
describe("DrizzleCatalogQueries.listCardFilterOptions", () => {
  let optionsDb: TestDatabase;

  beforeAll(async () => {
    optionsDb = await createTestDatabase();
    const uow = new DrizzleUnitOfWork(optionsDb.db);
    await uow.run((tx) => tx.cardSets.save(set));
    const saved = [
      cardEntity({
        front: cardFace({ name: "Front", subtypes: ["SWORD", "HUMAN"] }),
        back: cardFace({ name: "Back", subtypes: ["ANGEL"] }),
        editions: [
          printed(10, "Bob Art", { back: cardEditionFace({ illustrator: "Carol" }) }),
          printed(2, "Bob Art"),
          printed(2, "BOB ART"),
          printed(2, null),
          printed(7, "Withdrawn Edition", { withdrawnAt: WITHDRAWN_AT }),
        ],
      }),
      cardEntity({
        front: cardFace({ name: "Other", subtypes: ["HUMAN"] }),
        editions: [printed(1, "alice")],
      }),
      cardEntity({
        front: cardFace({ name: "Gone", subtypes: ["GHOST"] }),
        editions: [printed(8, "Withdrawn Card")],
        withdrawnAt: WITHDRAWN_AT,
      }),
    ];
    for (const c of saved) await uow.run((tx) => tx.cards.save(c));
  });

  afterAll(async () => {
    await optionsDb.drop();
  });

  it("取り下げていないカードとエディションの値を、重ねずに順に返す", async () => {
    expect(await new DrizzleCatalogQueries(optionsDb.db).listCardFilterOptions()).toEqual({
      subtypes: ["ANGEL", "HUMAN", "SWORD"],
      // Bob Art は大文字・小文字の違う書き方をまとめ、最も多い書き方で返す
      illustrators: ["alice", "Bob Art", "Carol"],
      rarities: [1, 2, 10],
    });
  });
});
