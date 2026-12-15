import { randomUUIDv7 } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { CardFilter } from "../../../../application/queries/catalog-queries.js";
import type { CardSet } from "../../../../domain/aggregates/card-set/entities/card-set.js";
import type { CardFaceSnapshot } from "../../../../domain/aggregates/card/commands.js";
import { parseCardEditionFace } from "../../../../domain/aggregates/card/entities/card-edition-face.js";
import type { CardEdition } from "../../../../domain/aggregates/card/entities/card-edition.js";
import { parseCardFace } from "../../../../domain/aggregates/card/entities/card-face.js";
import type { Card } from "../../../../domain/aggregates/card/entities/card.js";
import { CardClass } from "../../../../domain/value-objects/card-class.js";
import { CardEditionId } from "../../../../domain/value-objects/card-edition-id.js";
import { CardId } from "../../../../domain/value-objects/card-id.js";
import { CardSetPrefix } from "../../../../domain/value-objects/card-set-prefix.js";
import { CardSpeed } from "../../../../domain/value-objects/card-speed.js";
import { CardType } from "../../../../domain/value-objects/card-type.js";
import { CollectorNumber } from "../../../../domain/value-objects/collector-number.js";
import { Element } from "../../../../domain/value-objects/element.js";
import { Legality } from "../../../../domain/value-objects/legality.js";
import { Rarity } from "../../../../domain/value-objects/rarity.js";
import { Subtype } from "../../../../domain/value-objects/subtype.js";
import { cardSet } from "../../__tests__/helpers/entities.js";
import { createTestDatabase, type TestDatabase } from "../../__tests__/helpers/test-database.js";
import { DrizzleUnitOfWork } from "../../unit-of-work.js";
import { DrizzleCatalogQueries } from "../catalog-queries.js";

const UPDATED_AT = new Date("2026-01-01T00:00:00Z");

let database: TestDatabase;
let queries: DrizzleCatalogQueries;

const cbl = cardSet({ prefix: CardSetPrefix("CBL") });
const rec = cardSet({ prefix: CardSetPrefix("ReC-SKY") });

// 名前の順に並ぶよう、頭文字を A から振る。
beforeAll(async () => {
  database = await createTestDatabase();
  queries = new DrizzleCatalogQueries(database.db);
  const uow = new DrizzleUnitOfWork(database.db);
  for (const s of [cbl, rec]) await uow.run((tx) => tx.cardSets.save(s));

  const saved = [
    card(
      face("Ally", {
        elements: ["FIRE", "WIND"],
        classes: ["MAGE", "CLERIC"],
        types: ["UNIQUE", "ALLY"],
        subtypes: ["HUMAN"],
        cost: { type: "reserve", value: 2 },
        life: 3,
        power: 1,
        effectRaw: "On Enter: Draw 100% of a card.",
      }),
      [edition(cbl, 1, "Alice"), edition(rec, 4, "Bob")],
    ),
    card(
      face("Blade", {
        classes: ["WARRIOR"],
        types: ["REGALIA", "WEAPON"],
        subtypes: ["SWORD"],
        cost: { type: "memory", value: 0 },
        power: 2,
        durability: 3,
      }),
      [edition(rec, 1, "Bob"), edition(cbl, 4, "Bob", UPDATED_AT)],
    ),
    card(
      face("Champion", {
        elements: ["FIRE"],
        types: ["CHAMPION"],
        cost: { type: "memory", value: 1 },
        level: 1,
        life: 20,
      }),
      [edition(rec, 3, "Carol", null, "Dave")],
      face("Doll", {
        elements: ["WIND"],
        types: ["ALLY"],
        cost: { type: "none" },
        life: 5,
        power: 5,
      }),
    ),
    card(
      face("Song", {
        classes: ["CLERIC"],
        types: ["UNLOCKABLE", "ACTION"],
        subtypes: ["SKILL", "SONG"],
        cost: { type: "aria", value: 4 },
        speed: "fast",
      }),
      [edition(rec, 1, null)],
    ),
    card(face("Xenon", { cost: { type: "reserve", value: "X" }, speed: "slow" }), [
      edition(rec, 2, null),
    ]),
  ];
  for (const c of saved) await uow.run((tx) => tx.cards.save(c));
});

afterAll(async () => {
  await database.drop();
});

function face(name: string, overrides: Partial<CardFaceSnapshot>) {
  const key = randomUUIDv7();
  return parseCardFace({
    sourceId: key,
    slug: key,
    name,
    elements: ["NORM"],
    classes: [],
    types: ["ACTION"],
    subtypes: [],
    cost: { type: "reserve", value: 9 },
    level: null,
    life: null,
    power: null,
    durability: null,
    speed: null,
    effect: null,
    effectRaw: null,
    sourceUpdatedAt: UPDATED_AT,
    ...overrides,
  });
}

function edition(
  set: CardSet,
  rarity: number,
  illustrator: string | null,
  withdrawnAt: Date | null = null,
  backIllustrator?: string,
): CardEdition {
  return {
    id: CardEditionId(randomUUIDv7()),
    setId: set.id,
    collectorNumber: CollectorNumber("001"),
    rarity: Rarity(rarity),
    isDefault: false,
    withdrawnAt,
    front: editionFace(illustrator),
    back: backIllustrator === undefined ? null : editionFace(backIllustrator),
  };
}

function editionFace(illustrator: string | null) {
  const key = randomUUIDv7();
  return {
    ...parseCardEditionFace({
      sourceId: key,
      slug: key,
      illustrator,
      collaborators: [],
      flavor: null,
      imageSourcePath: `/cards/images/${key}.jpg`,
      sourceUpdatedAt: UPDATED_AT,
    }),
    imageId: null,
  };
}

function card(
  front: Card["front"],
  editions: readonly CardEdition[],
  back: Card["back"] = null,
): Card {
  return {
    id: CardId(randomUUIDv7()),
    version: 0,
    front,
    back,
    legality: Legality({}),
    rulings: [],
    references: [],
    editions,
    withdrawnAt: null,
  };
}

const between = (min: number | null, max: number | null) => ({ min, max });

describe("DrizzleCatalogQueries.listCards の絞り込み", () => {
  it.each<[string, CardFilter, string[]]>([
    ["効果文が含む文字列（大文字小文字を区別しない）", { text: "dRAW" }, ["Ally"]],
    ["効果文の % は記号として読まない", { text: "100% of" }, ["Ally"]],
    ["効果文の % を何にでも合う記号にしない", { text: "On%card" }, []],
    ["属性のどれか", { element: [[Element("WIND"), Element("CRUX")]] }, ["Ally", "Champion"]],
    ["属性のすべて", { element: [[Element("FIRE")], [Element("WIND")]] }, ["Ally"]],
    [
      "class のどれか",
      { class: [[CardClass("CLERIC"), CardClass("WARRIOR")]] },
      ["Ally", "Blade", "Song"],
    ],
    [
      "type のどれかと、もう 1 つの type",
      { type: [[CardType("ALLY"), CardType("WEAPON")], [CardType("UNIQUE")]] },
      ["Ally"],
    ],
    ["subtype", { subtype: [[Subtype("SONG")]] }, ["Song"]],
    ["コストの種類のどれか", { costType: ["aria", "memory"] }, ["Blade", "Champion", "Song"]],
    [
      "コストの値。X コストとコストのない面には当たらない",
      { cost: between(null, 2) },
      ["Ally", "Blade", "Champion"],
    ],
    ["コスト 0", { cost: between(0, 0) }, ["Blade"]],
    ["X コスト", { cost: "X" }, ["Xenon"]],
    ["level", { level: between(1, null) }, ["Champion"]],
    ["life の両端を含む範囲。裏の面にも当たる", { life: between(3, 5) }, ["Ally", "Champion"]],
    ["power の下限", { power: between(2, null) }, ["Blade", "Champion"]],
    ["durability の上限。値のない面には当たらない", { durability: between(null, 3) }, ["Blade"]],
    ["speed", { speed: [CardSpeed("slow")] }, ["Xenon"]],
    ["speed のどれか", { speed: [CardSpeed("slow"), CardSpeed("fast")] }, ["Song", "Xenon"]],
    [
      "セットの略号（大文字小文字を区別しない）。取り下げたエディションは数えない",
      { set: [CardSetPrefix("cbl")] },
      ["Ally"],
    ],
    [
      "セットの略号のどれか",
      { set: [CardSetPrefix("CBL"), CardSetPrefix("REC-SKY")], rarity: [Rarity(4)] },
      ["Ally"],
    ],
    ["レアリティのどれか", { rarity: [Rarity(2), Rarity(3)] }, ["Champion", "Xenon"]],
    ["イラストレーターの名前の一部", { illustrator: "aLi" }, ["Ally"]],
    ["裏の面のイラストレーター", { illustrator: "Dave" }, ["Champion"]],
    ["名前とほかの条件", { name: "ally", type: [[CardType("ALLY")]] }, ["Ally"]],
    ["名前は合うがほかの条件に合わない", { name: "ally", type: [[CardType("ACTION")]] }, []],
  ])("%s", async (_, filter, names) => {
    const page = await queries.listCards({ limit: 10, offset: 0, ...filter });

    expect(page.items.map((c) => c.front.characteristics.name)).toEqual(names);
    expect(page.total).toBe(names.length);
  });

  it("面の条件を、表と裏で分けて満たすカードは返さない", async () => {
    const filter = { element: [[Element("FIRE")]], type: [[CardType("ALLY")]] };
    const page = await queries.listCards({ limit: 10, offset: 0, ...filter });

    expect(page.items.map((c) => c.front.characteristics.name)).toEqual(["Ally"]);
  });

  it("エディションの条件を、別々のエディションで満たすカードは返さない", async () => {
    const filter = { set: [CardSetPrefix("CBL")], rarity: [Rarity(4)] };

    expect(await queries.listCards({ limit: 10, offset: 0, ...filter })).toMatchObject({
      total: 0,
      items: [],
    });
  });
});
