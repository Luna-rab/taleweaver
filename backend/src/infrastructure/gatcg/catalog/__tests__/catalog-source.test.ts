import { describe, expect, it } from "vitest";

import { GatcgCatalogSource, parseCards } from "../catalog-source.js";
import { card } from "./helpers/gatcg-card.js";

describe("parseCards", () => {
  it("取得元の表記の揺れを直し、裏面をエディションの other_orientations から読む", () => {
    const fetched = parseCards({ cards: [card("a")], totalCards: 1 });
    const [snapshot] = fetched.cards;
    expect(snapshot).toMatchObject({
      front: { sourceId: "a", cost: { type: "reserve", value: "X" }, speed: "fast" },
      back: { sourceId: "a-back", speed: null },
      legality: {},
      rulings: [{ title: null, addedOn: "2023-02-06" }],
      references: [{ kind: "GENERATE", targetSlug: "crystal-mastery" }],
      editions: [
        { setSourceId: "set-1", front: { sourceId: "a-ed" }, back: { sourceId: "a-ed-back" } },
      ],
    });
    expect(fetched.sets).toEqual([
      {
        sourceId: "set-1",
        prefix: "DOA 1st",
        name: "Dawn of Ashes",
        language: "EN",
        releaseDate: "2024-01-24",
        sourceUpdatedAt: new Date("2025-01-18T17:40:17.152Z"),
      },
    ]);
  });

  it("形が合わないカードは飛ばすが、取得に含まれたものとして数える", () => {
    const fetched = parseCards({ cards: [card("a"), card("b", { rule: null })], totalCards: 2 });
    expect(fetched.cards.map((c) => c.front.sourceId)).toEqual(["a"]);
    expect(fetched.skipped).toEqual([{ sourceId: "b", issues: expect.stringContaining("rule") }]);
    expect(fetched.includedCards).toEqual([
      { sourceId: "a", slug: "a-slug" },
      { sourceId: "b", slug: "b-slug" },
    ]);
    expect(fetched.canDecideWithdrawals).toBe(true);
  });

  it("id と slug も読めないカードがあれば、取り下げを決めないようにする", () => {
    const fetched = parseCards({ cards: [card("a"), { name: "no id" }], totalCards: 2 });
    expect(fetched.cards).toHaveLength(1);
    expect(fetched.canDecideWithdrawals).toBe(false);
  });

  it("同じカードが 2 つのページに出ても 1 枚に数え、総数と合わなければ例外を投げる", () => {
    expect(parseCards({ cards: [card("a"), card("a")], totalCards: 1 }).cards).toHaveLength(1);
    expect(() => parseCards({ cards: [card("a"), card("a")], totalCards: 2 })).toThrow(
      "取得元の総数",
    );
  });
});

describe("GatcgCatalogSource", () => {
  it("呼ぶたびに取得し直し、取得したカードを直して返す", async () => {
    const responses = [
      { cards: [card("a")], totalCards: 1 },
      { cards: [card("a"), card("b")], totalCards: 2 },
    ].values();
    const source = new GatcgCatalogSource(async () => responses.next().value!);

    const first = await source.fetchAll();
    const second = await source.fetchAll();

    expect(first.includedCards.map((c) => c.sourceId)).toEqual(["a"]);
    expect(second.cards.map((c) => c.front.sourceId)).toEqual(["a", "b"]);
  });
});
