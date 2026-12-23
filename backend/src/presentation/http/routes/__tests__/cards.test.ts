import { randomUUIDv7 } from "node:crypto";

import { describe, expect, it, vi } from "vitest";

import type {
  CardFilterOptions,
  CardView,
} from "../../../../application/queries/catalog-queries.js";
import { Illustrator } from "../../../../domain/value-objects/illustrator.js";
import { Rarity } from "../../../../domain/value-objects/rarity.js";
import { Subtype } from "../../../../domain/value-objects/subtype.js";
import { cardRoutes } from "../cards.js";

// 応答の中身は query が組み立てるので、ここでは受け取った値をそのまま JSON にすることだけを確かめる。
const CARD = { id: randomUUIDv7() } as unknown as CardView;
const FILTER_OPTIONS: CardFilterOptions = {
  subtypes: [Subtype("HUMAN")],
  illustrators: [Illustrator("Alice")],
  rarities: [Rarity(1)],
};

function setup(findCard: () => Promise<CardView | null> = async () => CARD) {
  const catalog = {
    listCards: vi.fn(async (page: { limit: number; offset: number }) => ({
      items: [CARD],
      total: 1,
      ...page,
    })),
    listCardFilterOptions: async () => FILTER_OPTIONS,
    findCard: vi.fn(findCard),
  };
  return { routes: cardRoutes(catalog), catalog };
}

describe("GET /filter-options", () => {
  it("カードの id として読まず、条件に使える値を返す", async () => {
    const { routes, catalog } = setup();

    const res = await routes.request("/filter-options");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(FILTER_OPTIONS);
    expect(catalog.findCard).not.toHaveBeenCalled();
  });
});

describe("GET /", () => {
  it("limit と offset を省けば 50 件目まで（offset 0）を返す", async () => {
    const { routes, catalog } = setup();

    const res = await routes.request("/");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ items: [CARD], total: 1, limit: 50, offset: 0 });
    expect(catalog.listCards).toHaveBeenCalledWith({ limit: 50, offset: 0 });
  });

  it.each([
    ["1", "0"],
    ["100", "2535"],
  ])("limit=%s と offset=%s を数にして渡す", async (limit, offset) => {
    const { routes, catalog } = setup();

    const res = await routes.request(`/?limit=${limit}&offset=${offset}`);

    expect(res.status).toBe(200);
    expect(catalog.listCards).toHaveBeenCalledWith({
      limit: Number(limit),
      offset: Number(offset),
    });
  });

  it("name の前後の空白を除いて渡す", async () => {
    const { routes, catalog } = setup();

    const res = await routes.request(`/?name=${encodeURIComponent("  nameless champ  ")}`);

    expect(res.status).toBe(200);
    expect(catalog.listCards).toHaveBeenCalledWith({
      limit: 50,
      offset: 0,
      name: "nameless champ",
    });
  });

  it.each([
    ["空白だけ", "   "],
    ["空", ""],
  ])("name が%sなら、name を付けなかったものとして渡す", async (_, name) => {
    const { routes, catalog } = setup();

    await routes.request(`/?name=${encodeURIComponent(name)}`);

    expect(catalog.listCards.mock.calls[0]![0]).toStrictEqual({
      limit: 50,
      offset: 0,
      name: undefined,
    });
  });

  it("name は 100 文字まで受け付ける", async () => {
    const { routes } = setup();

    expect((await routes.request(`/?name=${"a".repeat(100)}`)).status).toBe(200);
  });

  it.each<[string, Record<string, unknown>]>([
    // 大文字にそろえ、カンマ区切りは「どれか」、キーの繰り返しは「すべて」
    ["element=fire, WIND", { element: [["FIRE", "WIND"]] }],
    ["type=ally,item&type=unique", { type: [["ALLY", "ITEM"], ["UNIQUE"]] }],
    ["type=lesser boon", { type: [["LESSER BOON"]] }],
    ["class=mage", { class: [["MAGE"]] }],
    ["subtype=song", { subtype: [["SONG"]] }],
    ["costType=aria,none", { costType: ["aria", "none"] }],
    ["cost=x", { cost: "X" }],
    ["cost=0", { cost: { min: 0, max: 0 } }],
    ["level=2..", { level: { min: 2, max: null } }],
    ["life=..9999", { life: { min: null, max: 9999 } }],
    ["power=0..3", { power: { min: 0, max: 3 } }],
    ["durability= 1 ", { durability: { min: 1, max: 1 } }],
    ["speed=fast,slow", { speed: ["fast", "slow"] }],
    ["set=DOA 1st,CBL", { set: ["DOA 1st", "CBL"] }],
    ["rarity=1,9", { rarity: [1, 9] }],
    ["sort=costDesc", { sort: "costDesc" }],
    ["text= draw a card &illustrator=studio", { text: "draw a card", illustrator: "studio" }],
    // 検索語の書き方をそろえる
    [
      "name=Avarita’s&text=ｃａｎ’ｔ  draw&illustrator=Hanh　Chu",
      { name: "Avarita's", text: "can't draw", illustrator: "Hanh Chu" },
    ],
    // 空の値は、付けなかったものとして扱う
    ["element=&type=,&type=ally&cost=&power= &set=,", { type: [["ALLY"]] }],
  ])("%s を条件に直して渡す", async (q, filter) => {
    const { routes, catalog } = setup();

    const res = await routes.request(`/?${q.replaceAll(" ", "%20")}`);

    expect(res.status).toBe(200);
    expect(catalog.listCards).toHaveBeenCalledWith({ limit: 50, offset: 0, ...filter });
  });

  it.each([
    "element=shadow",
    "type=ally,spell",
    "class=bard",
    "costType=gold",
    "cost=-1",
    "cost=..",
    "cost=10000",
    "power=1...3",
    "power=1..2..3",
    "power=X",
    "life=abc",
    "life=..10000",
    "speed=quick",
    "sort=power",
    "rarity=0",
    "rarity=1.5",
    "rarity=10000",
    "set=CBL&set=DOA",
    `text=${"a".repeat(101)}`,
    "limit=0",
    "limit=101",
    "limit=abc",
    "limit=1.5",
    "offset=-1",
    `name=${"a".repeat(101)}`,
  ])("%s は 400 にし、query を呼ばない", async (q) => {
    const { routes, catalog } = setup();

    const res = await routes.request(`/?${q}`);

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: expect.any(String) });
    expect(catalog.listCards).not.toHaveBeenCalled();
  });
});

describe("GET /:id", () => {
  it("見つかれば 200 で返す", async () => {
    const { routes, catalog } = setup();
    const id = randomUUIDv7();

    const res = await routes.request(`/${id}`);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(CARD);
    expect(catalog.findCard).toHaveBeenCalledWith(id);
  });

  it("見つからなければ 404 を返す", async () => {
    const { routes } = setup(async () => null);

    const res = await routes.request(`/${randomUUIDv7()}`);

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: expect.any(String) });
  });

  it("id が UUID でなければ 400 にし、query を呼ばない", async () => {
    const { routes, catalog } = setup();

    const res = await routes.request("/not-a-uuid");

    expect(res.status).toBe(400);
    expect(catalog.findCard).not.toHaveBeenCalled();
  });
});
