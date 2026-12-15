import { describe, expect, it } from "vitest";

import { collectSets, toCardSnapshot } from "../mappers.js";
import { cardSchema } from "../schemas.js";
import { card, editionFace, face, set } from "./helpers/gatcg-card.js";

const parse = (raw: unknown) => cardSchema.parse(raw);

/** 裏面のない、1 つのエディションを持つカード。 */
function singleFaced(uuid: string, overrides: Record<string, unknown> = {}) {
  const edition = card(uuid).editions[0]!;
  return card(uuid, { editions: [{ ...edition, other_orientations: [] }], ...overrides });
}

/** 項目を上書きした、裏面のない 1 つのエディションを持つカード。 */
function withEdition(uuid: string, overrides: Record<string, unknown>, cardOverrides = {}) {
  const edition = singleFaced(uuid).editions[0]!;
  return parse(card(uuid, { editions: [{ ...edition, ...overrides }], ...cardOverrides }));
}

describe("toCardSnapshot", () => {
  it("どのエディションにも裏面がなければ、カードとエディションの裏面を null にする", () => {
    const snapshot = toCardSnapshot(parse(singleFaced("a")));

    expect(snapshot.back).toBeNull();
    expect(snapshot.editions.map((e) => e.back)).toEqual([null]);
  });

  it("フォーマットごとの枚数の制限を、制限の数だけにして渡す", () => {
    const snapshot = toCardSnapshot(
      parse(card("a", { legality: { STANDARD: { limit: 1 }, SPOILER: { limit: 0 } } })),
    );

    expect(snapshot.legality).toEqual({ STANDARD: 1, SPOILER: 0 });
  });

  it("中身が null のフォーマットは、制限がないものとして落とす", () => {
    const snapshot = toCardSnapshot(
      parse(card("a", { legality: { DRAFT: null, STANDARD: { limit: 0 } } })),
    );

    expect(snapshot.legality).toEqual({ STANDARD: 0 });
  });

  it("コストのない面はコストを none にし、数字の文字列のコストは数にする", () => {
    const noCost = toCardSnapshot(parse(card("a", { cost: { type: "none" } })));
    const numeric = toCardSnapshot(parse(card("b", { cost: { type: "memory", value: "-1" } })));

    const aria = toCardSnapshot(parse(card("c", { cost: { type: "aria", value: "4" } })));

    expect(noCost.front.cost).toEqual({ type: "none" });
    expect(numeric.front.cost).toEqual({ type: "memory", value: -1 });
    expect(aria.front.cost).toEqual({ type: "aria", value: 4 });
  });

  it("speed が false なら slow にする", () => {
    expect(toCardSnapshot(parse(card("a", { speed: false }))).front.speed).toBe("slow");
  });

  it("名前・裁定・イラストレーターの書き方をそろえ、フレーバーは前後の空白だけを除く", () => {
    const snapshot = toCardSnapshot(
      withEdition(
        "a",
        { illustrator: " 木叶\n", flavor: "“你好，  吧？” \n — Nico " },
        {
          name: "Avarita’s  Mire ",
          rule: [{ title: "", date_added: "2023-02-06", description: "’ranged 3.’\n\n" }],
        },
      ),
    );

    expect(snapshot.front.name).toBe("Avarita's Mire");
    expect(snapshot.rulings[0]!.description).toBe("'ranged 3.'");
    expect(snapshot.editions[0]!.front).toMatchObject({
      illustrator: "木叶",
      flavor: "“你好，  吧？” \n — Nico",
    });
  });

  it.each([null, "", " \n"])("フレーバーが %j なら null にする", (flavor) => {
    const { editions } = toCardSnapshot(withEdition("a", { flavor }));

    expect(editions[0]!.front.flavor).toBeNull();
  });

  it("イラストレーターがなければ null のまま渡す", () => {
    const { editions } = toCardSnapshot(withEdition("a", { illustrator: null }));

    expect(editions[0]!.front.illustrator).toBeNull();
  });

  it("検索用の効果文は書き方をそろえ、記法つきの効果文は取得元のまま渡す", () => {
    const { front } = toCardSnapshot(
      parse(card("a", { effect: "**Can’t**  draw.\n", effect_raw: "Can’t  draw.\n" })),
    );

    expect(front).toMatchObject({ effect: "**Can’t**  draw.\n", effectRaw: "Can't draw." });
  });

  it("検索用の効果文がなければ null のまま渡す", () => {
    expect(toCardSnapshot(parse(card("a", { effect_raw: null }))).front.effectRaw).toBeNull();
  });

  it("裁定の題が空でなければそのまま渡し、0 で埋められない形の日付はそのまま渡す", () => {
    const snapshot = toCardSnapshot(
      parse(card("a", { rule: [{ title: "Q", date_added: "Feb 6", description: "A." }] })),
    );

    expect(snapshot.rulings).toEqual([{ title: "Q", addedOn: "Feb 6", description: "A." }]);
  });

  it("裏面は、最初に裏面を持つエディションのものを使う", () => {
    const withBack = card("a").editions[0]!;
    const otherBack = {
      ...withBack,
      ...editionFace("a-ed2"),
      other_orientations: [{ ...face("other-back"), edition: editionFace("a-ed2-back") }],
    };
    const snapshot = toCardSnapshot(
      parse(card("a", { editions: [singleFaced("a").editions[0], withBack, otherBack] })),
    );

    expect(snapshot.back?.sourceId).toBe("a-back");
  });
});

/** セットの値を上書きした、1 つのエディションを持つカード。 */
function inSet(uuid: string, overrides: Record<string, unknown>) {
  return withEdition(uuid, { set: { ...set, ...overrides } });
}

describe("collectSets", () => {
  it("発売日のないセットは releaseDate を null にする", () => {
    const sets = collectSets([inSet("a", { release_date: null })]);

    expect(sets.map((s) => s.releaseDate)).toEqual([null]);
  });

  it("セットの名前の引用符をそろえる", () => {
    const sets = collectSets([inSet("a", { name: "Pantheon Deck Sky’s Cantatrice" })]);

    expect(sets.map((s) => s.name)).toEqual(["Pantheon Deck Sky's Cantatrice"]);
  });

  it("複数のカードに同じ id のセットが出ても 1 つにまとめ、最初に出たものを使う", () => {
    const sets = collectSets([inSet("a", { name: "first" }), inSet("b", { name: "second" })]);

    expect(sets.map((s) => [s.sourceId, s.name])).toEqual([["set-1", "first"]]);
  });

  it("セットは、カードに最初に出た順に並べる", () => {
    const sets = collectSets([
      inSet("a", { id: "set-b" }),
      inSet("b", { id: "set-a" }),
      inSet("c", { id: "set-b" }),
    ]);

    expect(sets.map((s) => s.sourceId)).toEqual(["set-b", "set-a"]);
  });
});
