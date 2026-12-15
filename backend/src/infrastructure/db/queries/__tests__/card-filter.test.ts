import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { CardFilter } from "../../../../application/queries/catalog-queries.js";
import type { CardSet } from "../../../../domain/aggregates/card-set/entities/card-set.js";
import type { CardEdition } from "../../../../domain/aggregates/card/entities/card-edition.js";
import { CardClass } from "../../../../domain/value-objects/card-class.js";
import { CardSetPrefix } from "../../../../domain/value-objects/card-set-prefix.js";
import { CardSpeed } from "../../../../domain/value-objects/card-speed.js";
import { CardType } from "../../../../domain/value-objects/card-type.js";
import { Element } from "../../../../domain/value-objects/element.js";
import { Rarity } from "../../../../domain/value-objects/rarity.js";
import { Subtype } from "../../../../domain/value-objects/subtype.js";
import {
  card,
  cardEdition,
  cardEditionFace,
  cardFace,
  cardSet,
} from "../../__tests__/helpers/entities.js";
import { createTestDatabase, type TestDatabase } from "../../__tests__/helpers/test-database.js";
import { DrizzleUnitOfWork } from "../../unit-of-work.js";
import { DrizzleCatalogQueries } from "../catalog-queries.js";

let database: TestDatabase;
let queries: DrizzleCatalogQueries;

const cbl = cardSet({ prefix: CardSetPrefix("CBL") });
const rec = cardSet({ prefix: CardSetPrefix("ReC-SKY") });

// 名前の順に並ぶよう、頭文字を A から振る。指定しない値は cardFace の既定（NORM の ACTION でコスト 9）になる。
beforeAll(async () => {
  database = await createTestDatabase();
  queries = new DrizzleCatalogQueries(database.db);
  const uow = new DrizzleUnitOfWork(database.db);
  for (const s of [cbl, rec]) await uow.run((tx) => tx.cardSets.save(s));

  const saved = [
    card({
      front: cardFace({
        name: "Ally",
        elements: ["FIRE", "WIND"],
        classes: ["MAGE", "CLERIC"],
        types: ["UNIQUE", "ALLY"],
        subtypes: ["HUMAN"],
        cost: { type: "reserve", value: 2 },
        life: 3,
        power: 1,
        effectRaw: "On Enter: Draw 100% of a card.",
      }),
      editions: [edition(cbl, 1, "Alice"), edition(rec, 4, "Bob")],
    }),
    card({
      front: cardFace({
        name: "Blade",
        classes: ["WARRIOR"],
        types: ["REGALIA", "WEAPON"],
        subtypes: ["SWORD"],
        cost: { type: "memory", value: 0 },
        power: 2,
        durability: 3,
      }),
      editions: [
        edition(rec, 1, "Bob"),
        edition(cbl, 4, "Bob", { withdrawnAt: new Date("2026-01-01T00:00:00Z") }),
      ],
    }),
    card({
      front: cardFace({
        name: "Champion",
        elements: ["FIRE"],
        types: ["CHAMPION"],
        cost: { type: "memory", value: 1 },
        level: 1,
        life: 20,
      }),
      back: cardFace({
        name: "Doll",
        elements: ["WIND"],
        types: ["ALLY"],
        cost: { type: "none" },
        life: 5,
        power: 5,
      }),
      editions: [edition(rec, 3, "Carol", { back: cardEditionFace({ illustrator: "Dave" }) })],
    }),
    card({
      front: cardFace({
        name: "Song",
        classes: ["CLERIC"],
        types: ["UNLOCKABLE", "ACTION"],
        subtypes: ["SKILL", "SONG"],
        cost: { type: "aria", value: 4 },
        speed: "fast",
      }),
      editions: [edition(rec, 1, null)],
    }),
    card({
      front: cardFace({ name: "Xenon", cost: { type: "reserve", value: "X" }, speed: "slow" }),
      editions: [edition(rec, 2, null)],
    }),
  ];
  for (const c of saved) await uow.run((tx) => tx.cards.save(c));
});

afterAll(async () => {
  await database.drop();
});

function edition(
  set: CardSet,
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

const between = (min: number | null, max: number | null) => ({ min, max });

describe("DrizzleCatalogQueries.listCards の絞り込み", () => {
  it.each<[string, CardFilter, string[]]>([
    ["効果文が含む文字列（大文字小文字を区別しない）", { text: "dRAW" }, ["Ally"]],
    ["効果文の % は記号として読まない", { text: "100% of" }, ["Ally"]],
    ["効果文の % を何にでも合う記号にしない", { text: "0%of" }, []],
    ["効果文が、語の途中までを含む", { text: "aw 100% of a ca" }, ["Ally"]],
    ["効果文の語の順と語形が違う", { text: "cards  drawing entered" }, ["Ally"]],
    ["効果文が、一部の語しか含まない", { text: "draw two cards" }, []],
    ["全文検索が無視する語だけの文字列", { text: "of a" }, ["Ally"]],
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
      "表と裏で条件を分けて満たすカードは返さない",
      { element: [[Element("FIRE")]], type: [[CardType("ALLY")]] },
      ["Ally"],
    ],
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
    [
      "別々のエディションで条件を分けて満たすカードは返さない",
      { set: [CardSetPrefix("CBL")], rarity: [Rarity(4)] },
      [],
    ],
    ["名前とほかの条件", { name: "ally", type: [[CardType("ALLY")]] }, ["Ally"]],
    ["名前は合うがほかの条件に合わない", { name: "ally", type: [[CardType("ACTION")]] }, []],
  ])("%s", async (_, filter, names) => {
    const page = await queries.listCards({ limit: 10, offset: 0, ...filter });

    expect(page.items.map((c) => c.front.characteristics.name)).toEqual(names);
    expect(page.total).toBe(names.length);
  });
});

// 並べる順を確かめるには、同じ文字列に当たるカードが何枚も要る。上のカードに足すと上の結果が変わるので、DB を分ける。
describe("DrizzleCatalogQueries.listCards で text を渡したときの順", () => {
  let textDb: TestDatabase;
  let textQueries: DrizzleCatalogQueries;

  beforeAll(async () => {
    textDb = await createTestDatabase();
    textQueries = new DrizzleCatalogQueries(textDb.db);
    const uow = new DrizzleUnitOfWork(textDb.db);
    await uow.run((tx) => tx.cardSets.save(cbl));
    // 名前の順に並べると、近い順の逆になる
    const effects: [string, string][] = [
      [
        "Amber Far",
        "Draw a card. If you control two or more allies, banish all cards in a graveyard.",
      ],
      ["Birch Near", "Each player draws two cards."],
      ["Cedar Exact", "Draw two cards."],
      ["Dune Exact", "You may draw two cards, then discard a card."],
      ["Elm None", "Destroy target ally."],
    ];
    for (const [name, effectRaw] of effects) {
      const c = card({ front: cardFace({ name, effectRaw }), editions: [edition(cbl, 1, null)] });
      await uow.run((tx) => tx.cards.save(c));
    }
  });

  afterAll(async () => {
    await textDb.drop();
  });

  const names = async (filter: CardFilter) =>
    (await textQueries.listCards({ limit: 10, offset: 0, ...filter })).items.map(
      (c) => c.front.characteristics.name,
    );

  it("ひと続きで含むカードを名前の順に先にし、その後に似ている順に置く", async () => {
    expect(await names({ text: "draw two cards" })).toEqual([
      "Cedar Exact",
      "Dune Exact",
      "Birch Near",
      "Amber Far",
    ]);
  });

  it("name も渡すと、名前の近さを先に比べる", async () => {
    expect(await names({ text: "draw two cards", name: "near" })).toEqual(["Birch Near"]);
    expect(await names({ text: "draw two cards", name: "dune exact" })).toEqual([
      "Dune Exact",
      "Cedar Exact",
    ]);
  });
});

describe("DrizzleCatalogQueries.listCardFilterOptions", () => {
  const WITHDRAWN = { withdrawnAt: new Date("2026-01-01T00:00:00Z") };
  let optionsDb: TestDatabase;
  let optionQueries: DrizzleCatalogQueries;

  beforeAll(async () => {
    optionsDb = await createTestDatabase();
    optionQueries = new DrizzleCatalogQueries(optionsDb.db);
    const uow = new DrizzleUnitOfWork(optionsDb.db);
    await uow.run((tx) => tx.cardSets.save(cbl));
    const saved = [
      card({
        front: cardFace({ name: "Front", subtypes: ["SWORD", "HUMAN"] }),
        back: cardFace({ name: "Back", subtypes: ["ANGEL"] }),
        editions: [
          edition(cbl, 10, "Bob Art", { back: cardEditionFace({ illustrator: "Carol" }) }),
          edition(cbl, 2, "Bob Art"),
          edition(cbl, 2, " bob art"),
          edition(cbl, 2, "BOB ART\n"),
          edition(cbl, 2, null),
          edition(cbl, 2, " "),
          edition(cbl, 7, "Withdrawn Edition", WITHDRAWN),
        ],
      }),
      card({
        front: cardFace({ name: "Other", subtypes: ["HUMAN"] }),
        editions: [edition(cbl, 1, "alice")],
      }),
      card({
        front: cardFace({ name: "Gone", subtypes: ["GHOST"] }),
        editions: [edition(cbl, 8, "Withdrawn Card")],
        ...WITHDRAWN,
      }),
    ];
    for (const c of saved) await uow.run((tx) => tx.cards.save(c));
  });

  afterAll(async () => {
    await optionsDb.drop();
  });

  it("取り下げていないカードとエディションの値を、重ねずに順に返す", async () => {
    expect(await optionQueries.listCardFilterOptions()).toEqual({
      subtypes: ["ANGEL", "HUMAN", "SWORD"],
      // Bob Art は空白と大文字・小文字の違う書き方をまとめ、最も多い書き方で返す
      illustrators: ["alice", "Bob Art", "Carol"],
      rarities: [1, 2, 10],
    });
  });
});
