import { randomUUID } from "node:crypto";

import { describe, expect, it } from "vitest";

import { CardEditionId } from "../../../value-objects/card-edition-id.js";
import { CardId } from "../../../value-objects/card-id.js";
import { CardSetId } from "../../../value-objects/card-set-id.js";
import { FaceSide } from "../../../value-objects/face-side.js";
import { ImageId } from "../../../value-objects/image-id.js";
import type { Decision } from "../../decision.js";
import { CardAggregate } from "../card-aggregate.js";
import type {
  CardEditionFaceSnapshot,
  CardEditionSnapshot,
  CardCommand,
  CardSnapshot,
} from "../commands.js";
import type { Card } from "../entities/card.js";
import type { CardEvent } from "../events.js";
import type { CardOperations } from "../operations.js";
import { hasFaceKey } from "./helpers/face-keys.js";

const SET_ID = CardSetId(randomUUID());
const SYNCED_AT = new Date("2026-11-28T00:00:00Z");

function edition(
  sourceId: string,
  overrides: Partial<CardEditionSnapshot> = {},
): CardEditionSnapshot {
  return {
    setSourceId: "set-1",
    collectorNumber: "001",
    rarity: 1,
    isDefault: false,
    front: editionFace(sourceId),
    back: null,
    ...overrides,
  };
}

function editionFace(sourceId: string): CardEditionFaceSnapshot {
  return {
    sourceId,
    slug: `${sourceId}-slug`,
    illustrator: "someone",
    collaborators: [],
    flavor: null,
    imageSourcePath: `/cards/images/${sourceId}.jpg`,
    sourceUpdatedAt: new Date("2026-01-01T00:00:00Z"),
  };
}

function snapshot(overrides: Partial<CardSnapshot> = {}): CardSnapshot {
  return {
    front: {
      sourceId: "AbC123",
      slug: "lorraine-blademaster",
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
      sourceUpdatedAt: new Date("2026-01-01T00:00:00Z"),
    },
    back: null,
    legality: {},
    rulings: [{ title: null, addedOn: "2025-01-01", description: "A ruling." }],
    references: [{ kind: "SUMMON", targetSlug: "baby-slime" }],
    editions: [edition("ed-1", { isDefault: true })],
    ...overrides,
  };
}

/** 両面のカードで、エディション ed-1 と ed-2 の裏面を backOf で決める。 */
function withEditionBacks(backOf: (editionId: string) => CardEditionFaceSnapshot): CardSnapshot {
  const base = snapshot();
  return {
    ...base,
    back: { ...base.front, sourceId: "Back1", slug: "back-slug" },
    editions: [
      edition("ed-1", { isDefault: true, back: backOf("ed-1") }),
      edition("ed-2", { back: backOf("ed-2") }),
    ],
  };
}

function withFront(base: CardSnapshot, front: Partial<CardSnapshot["front"]>): CardSnapshot {
  return { ...base, front: { ...base.front, ...front } };
}

/** メモリ上の repository。application と同じく、accepted の events が空でなければ保存する。 */
function store(currentFetch: ReadonlySet<string> = new Set()) {
  const cards = new Map<string, Card>();
  const ops: CardOperations = {
    findById: async (id) => cards.get(id) ?? null,
    findByFrontSourceId: async (s) =>
      [...cards.values()].find((c) => c.front.sourceId === s) ?? null,
    findByFrontSlug: async (s) => [...cards.values()].find((c) => c.front.slug === s) ?? null,
    isInCurrentFetch: async (s) => currentFetch.has(s),
    findCardIdsByFaceKeys: async (keys) =>
      [...cards.values()].filter((c) => hasFaceKey(c, keys)).map((c) => c.id),
    findSetIdBySourceId: async (s) => (s === "set-1" ? SET_ID : null),
    newCardId: () => CardId(randomUUID()),
    newCardEditionId: () => CardEditionId(randomUUID()),
  };
  /** 照合して結び付いたカードの状態を返す。拒否したら state は null。 */
  const sync = async (s: CardSnapshot) => {
    const decision = await CardAggregate.execute(
      { type: "SyncCard", snapshot: s, syncedAt: SYNCED_AT },
      ops,
    );
    if (decision.kind === "rejected") return { state: null, decision };
    const { state } = decision.aggregate;
    if (decision.events.length > 0) cards.set(state.id, state);
    return { state, decision };
  };
  /** 保存済みのカードを load で読み、command を送る。 */
  const run = async (cardId: CardId, command: CardCommand) => {
    const card = await CardAggregate.load(cardId, ops);
    const decision = card.execute(command);
    if (decision.kind === "accepted" && decision.events.length > 0) {
      cards.set(card.state.id, card.state);
    }
    return { state: card.state, decision };
  };
  return { cards, run, sync };
}

/** accepted の events を返す。rejected なら reason を載せて失敗させる。 */
function eventsOf(decision: Decision<CardEvent>): readonly CardEvent[] {
  if (decision.kind === "rejected") throw new Error(`rejected: ${decision.reason}`);
  return decision.events;
}

const types = (decision: Decision<CardEvent>) => eventsOf(decision).map((e) => e.type);

const unchanged = { kind: "accepted", events: [] };

const rejectedWith = (reason: string) => ({
  kind: "rejected",
  reason: expect.stringContaining(reason),
});

describe("SyncCard", () => {
  it("新しいカードは CardRegistered だけを出し、裁定やエディションのイベントは出さない", async () => {
    const { sync } = store();
    const { state, decision } = await sync(snapshot());
    expect(types(decision)).toEqual(["CardRegistered"]);
    expect(state?.editions).toHaveLength(1);
    expect(state?.version).toBe(0);
  });

  it("同じスナップショットをもう一度送ると、イベントを出さずに受け付け、状態を変えない", async () => {
    const { sync } = store();
    const first = await sync(snapshot());
    const { state, decision } = await sync(snapshot());
    expect(eventsOf(decision)).toEqual([]);
    expect(state).toEqual(first.state);
  });

  it("面のルールに関わらない値が変わると CardFaceRevised を出し、版は読んだときのまま", async () => {
    const { cards, sync } = store();
    const registered = (await sync(snapshot())).state!;
    cards.set(registered.id, { ...registered, version: 3 });
    const { state, decision } = await sync(
      withFront(snapshot(), { slug: "lorraine-blademaster-2", effectRaw: "x" }),
    );
    expect(eventsOf(decision)).toMatchObject([
      { type: "CardFaceRevised", side: "front", after: { effectRaw: "x" } },
    ]);
    expect(state?.version).toBe(3);
  });

  it("コストが変わると CardCharacteristicsChanged を出す", async () => {
    const { sync } = store();
    await sync(snapshot());
    const { decision } = await sync(withFront(snapshot(), { cost: { type: "memory", value: 3 } }));
    expect(eventsOf(decision)).toMatchObject([
      {
        type: "CardCharacteristicsChanged",
        side: "front",
        before: { cost: { value: 2 } },
        after: { cost: { value: 3 } },
      },
    ]);
  });

  it("新しい裁定は CardRulingAdded になり、題に ERRATA を含むものだけをエラッタとして区別する", async () => {
    const { sync } = store();
    await sync(snapshot());
    const rulings = [
      ...snapshot().rulings,
      { title: "ERRATA, DTR", addedOn: "2026-11-01", description: "Memory cost 2 -> 3" },
      { title: null, addedOn: "2026-11-02", description: "Untitled." },
    ];
    const { decision } = await sync(snapshot({ rulings }));
    expect(eventsOf(decision)).toMatchObject([
      { type: "CardRulingAdded", isErrata: true, ruling: { title: "ERRATA, DTR" } },
      { type: "CardRulingAdded", isErrata: false, ruling: { title: null } },
    ]);
  });

  it("速さが変わると CardCharacteristicsChanged を出す", async () => {
    const { sync } = store();
    await sync(withFront(snapshot(), { speed: "fast" }));
    const { decision } = await sync(withFront(snapshot(), { speed: "slow" }));
    expect(eventsOf(decision)).toMatchObject([
      {
        type: "CardCharacteristicsChanged",
        before: { speed: "fast" },
        after: { speed: "slow" },
      },
    ]);
  });

  it("裁定が消えると CardRulingRemoved、並びだけが変わると CardRulingsReordered を出す", async () => {
    const { sync } = store();
    const two = [
      { title: null, addedOn: "2025-01-01", description: "A." },
      { title: null, addedOn: "2025-02-01", description: "B." },
    ];
    await sync(snapshot({ rulings: two }));

    const reordered = await sync(snapshot({ rulings: two.toReversed() }));
    expect(types(reordered.decision)).toEqual(["CardRulingsReordered"]);

    const removed = await sync(snapshot({ rulings: [two[0]!] }));
    expect(eventsOf(removed.decision)).toMatchObject([
      { type: "CardRulingRemoved", ruling: { description: "B." } },
    ]);
  });

  it("参照が変わると、増えた参照と消えた参照を CardReferencesChanged に載せる", async () => {
    const { sync } = store();
    await sync(snapshot());
    const { decision } = await sync(
      snapshot({ references: [{ kind: "MASTERY", targetSlug: "fractured-memories" }] }),
    );
    expect(eventsOf(decision)).toMatchObject([
      {
        type: "CardReferencesChanged",
        added: [{ targetSlug: "fractured-memories" }],
        removed: [{ targetSlug: "baby-slime" }],
      },
    ]);
  });

  it("禁止・制限が変わると、変わったフォーマットだけを CardLegalityChanged に載せる", async () => {
    const { sync } = store();
    await sync(snapshot({ legality: { DRAFT: 0 } }));
    const { decision } = await sync(snapshot({ legality: { DRAFT: 0, STANDARD: 0 } }));
    expect(eventsOf(decision)).toMatchObject([
      { type: "CardLegalityChanged", changes: [{ format: "STANDARD", before: null, after: 0 }] },
    ]);
    const lifted = await sync(snapshot({ legality: { STANDARD: 0 } }));
    expect(eventsOf(lifted.decision)).toMatchObject([
      { type: "CardLegalityChanged", changes: [{ format: "DRAFT", before: 0, after: null }] },
    ]);
  });

  it("エディションの増減・中身の変化・復帰を、それぞれのイベントで表し、消えた行は残す", async () => {
    const { sync } = store();
    await sync(snapshot());

    const added = await sync(
      snapshot({ editions: [edition("ed-1", { isDefault: true }), edition("ed-2")] }),
    );
    expect(types(added.decision)).toEqual(["CardEditionAdded"]);

    const removed = await sync(snapshot({ editions: [edition("ed-2", { isDefault: true })] }));
    expect(types(removed.decision).toSorted()).toEqual([
      "CardEditionRevised",
      "CardEditionWithdrawn",
    ]);
    const ed1 = removed.state?.editions.find((e) => e.front.sourceId === "ed-1");
    expect(ed1).toMatchObject({ isDefault: false, withdrawnAt: SYNCED_AT });

    // 取り下げたまま消えているエディションは、もう一度取り下げない。
    const stillGone = await sync(snapshot({ editions: [edition("ed-2", { isDefault: true })] }));
    expect(eventsOf(stillGone.decision)).toEqual([]);

    const back = await sync(
      snapshot({ editions: [edition("ed-1"), edition("ed-2", { isDefault: true })] }),
    );
    expect(types(back.decision)).toEqual(["CardEditionReinstated"]);
    expect(back.state?.editions.every((e) => e.withdrawnAt === null)).toBe(true);
  });

  it("取得元が id を振り直しても、slug で同じカードとして照合し、sourceId を書き換える", async () => {
    const { sync } = store();
    const first = await sync(snapshot());
    const { state, decision } = await sync(withFront(snapshot(), { sourceId: "NewId99" }));
    expect(eventsOf(decision)).toMatchObject([
      { type: "CardFaceRevised", after: { sourceId: "NewId99" } },
    ]);
    expect(state?.id).toBe(first.state?.id);
  });

  it("slug で見つかったカードの元の sourceId が今回の取得に残っていれば拒否する", async () => {
    const { cards, sync } = store(new Set(["AbC123"]));
    await sync(snapshot());
    const { state, decision } = await sync(withFront(snapshot(), { sourceId: "NewId99" }));
    // NewId99 は slug が重なった別のカードなので、見つけたカードには結び付けない。
    expect(decision).toEqual(
      rejectedWith("slug lorraine-blademaster のカードは sourceId AbC123 で既にあり"),
    );
    expect(state).toBeNull();
    expect([...cards.values()].map((c) => c.front.sourceId)).toEqual(["AbC123"]);
  });

  it("業務の規則に合わないカードは rejected にし、状態を変えない", async () => {
    const { cards, sync } = store();
    await sync(snapshot());
    const saved = structuredClone([...cards.values()]);
    const { decision } = await sync(withFront(snapshot(), { level: null }));
    expect(decision).toEqual({ kind: "rejected", reason: "CHAMPION は level を持つ" });
    expect([...cards.values()]).toEqual(saved);
  });

  it.each([
    [
      "表の sourceId",
      snapshot({ editions: [edition("ed-1", { isDefault: true }), edition("ed-1")] }),
    ],
    [
      "表の slug",
      snapshot({
        editions: [
          edition("ed-1", { isDefault: true }),
          edition("ed-2", { front: { ...editionFace("ed-2"), slug: "ed-1-slug" } }),
        ],
      }),
    ],
    ["裏どうしの sourceId", withEditionBacks(() => editionFace("shared-back"))],
    [
      "表と裏の sourceId",
      withEditionBacks((id) => (id === "ed-2" ? editionFace("ed-1") : editionFace("b"))),
    ],
  ])("エディションの面の%sが重なるカードは rejected にする", async (_, s) => {
    const { sync } = store();
    expect((await sync(s)).decision).toMatchObject({ kind: "rejected" });
  });

  it.each([
    ["sourceId", { slug: "back-slug" }],
    ["slug", { sourceId: "BaCk01" }],
  ])("カードの表と裏の面の%sが重なるカードは rejected にする", async (_, differ) => {
    const { sync } = store();
    const base = snapshot();
    const s: CardSnapshot = {
      ...base,
      back: { ...base.front, ...differ },
      editions: [edition("ed-1", { isDefault: true, back: editionFace("ed-1-back") })],
    };

    expect((await sync(s)).decision).toMatchObject({ kind: "rejected" });
  });

  it("取得元がエディションを別のカードに付け替えたら、取り下げて残る元のカードの id を理由に載せて rejected にする", async () => {
    const { sync } = store();
    const { state: a } = await sync(
      snapshot({ editions: [edition("ed-1", { isDefault: true }), edition("moved")] }),
    );
    // カード A から moved が消える。
    await sync(snapshot());
    const b = withFront(snapshot({ editions: [edition("moved", { isDefault: true })] }), {
      sourceId: "B1",
      slug: "card-b",
    });

    expect((await sync(b)).decision).toEqual(rejectedWith(a!.id));
  });

  it.each([
    [
      "カードの裏の面の sourceId",
      (base: CardSnapshot): CardSnapshot => ({
        ...base,
        back: { ...base.front, sourceId: "AbC123", slug: "b-back" },
        editions: [edition("b-ed", { isDefault: true, back: editionFace("b-ed-back") })],
      }),
    ],
    [
      "エディションの面の slug",
      (base: CardSnapshot): CardSnapshot => ({
        ...base,
        editions: [
          edition("b-ed", {
            isDefault: true,
            front: { ...editionFace("b-ed"), slug: "ed-1-slug" },
          }),
        ],
      }),
    ],
  ])("%sがほかのカードの面と重なるカードは rejected にする", async (_, build) => {
    const { sync } = store();
    await sync(snapshot());
    const b = build(withFront(snapshot(), { sourceId: "B1", slug: "card-b" }));

    expect((await sync(b)).decision).toMatchObject({ kind: "rejected" });
  });

  it("種別が持つべき特性のないカードは rejected にする", async () => {
    const { sync } = store();
    const ally = withFront(snapshot(), { types: ["ALLY"], level: null, life: 1, power: null });
    expect((await sync(ally)).decision).toEqual({
      kind: "rejected",
      reason: "ALLY・WEAPON・ATTACK は power を持つ",
    });
    const champion = withFront(snapshot(), { cost: { type: "none" } });
    expect((await sync(champion)).decision).toEqual({
      kind: "rejected",
      reason: "CHAMPION と REGALIA はメモリーコストを持つ",
    });
  });

  it("コストのないカードは、CHAMPION と REGALIA でなければ受け付ける", async () => {
    const { sync } = store();
    const { state } = await sync(
      withFront(snapshot(), { types: ["ACTION"], level: null, life: null, cost: { type: "none" } }),
    );
    expect(state?.front.characteristics.cost).toEqual({ type: "none" });
  });

  it("エディションの面の協力者やフレーバーテキストが変わると CardEditionRevised を出す", async () => {
    const { sync } = store();
    const face = editionFace("ed-1");
    await sync(
      snapshot({
        editions: [
          edition("ed-1", { isDefault: true, front: { ...face, collaborators: ["someone else"] } }),
        ],
      }),
    );
    const { decision } = await sync(
      snapshot({
        editions: [
          edition("ed-1", {
            isDefault: true,
            front: { ...face, collaborators: ["someone else", "another"], flavor: "A quote." },
          }),
        ],
      }),
    );
    expect(eventsOf(decision)).toMatchObject([
      {
        type: "CardEditionRevised",
        before: { front: { collaborators: ["someone else"], flavor: null } },
        after: { front: { collaborators: ["someone else", "another"], flavor: "A quote." } },
      },
    ]);
  });

  it("総合ルールの一覧にない属性・class・type のカードは rejected にする", async () => {
    const { sync } = store();
    for (const [field, value, reason] of [
      ["elements", "AQUA", "総合ルールにない属性: AQUA"],
      ["classes", "BARD", "総合ルールにない class: BARD"],
      ["types", "RELIC", "総合ルールにない type: RELIC"],
    ] as const) {
      const { decision } = await sync(withFront(snapshot(), { [field]: [value] }));
      expect(decision).toEqual({ kind: "rejected", reason });
    }
  });

  it("保存済みのカードと照合した後に拒否しても、保存済みのカードは変えない", async () => {
    const { cards, sync } = store();
    await sync(snapshot());
    const saved = structuredClone([...cards.values()]);
    // ed-2 の slug は保存済みの ed-1 と同じで、ed-1 の sourceId も取得に残っている（slug は変わった）。
    // この衝突は保存済みのカードのエディションと比べて初めて分かるので、照合の後の拒否になる。
    const renamed = edition("ed-1", { isDefault: true });
    const clash = edition("ed-2");
    const { state, decision } = await sync(
      snapshot({
        editions: [
          { ...renamed, front: { ...renamed.front, slug: "ed-1-renamed" } },
          { ...clash, front: { ...clash.front, slug: "ed-1-slug" } },
        ],
      }),
    );
    expect(decision).toEqual(
      rejectedWith("エディションの slug ed-1-slug は sourceId ed-1 で既にあり"),
    );
    expect(state).toBeNull();
    expect([...cards.values()]).toEqual(saved);
  });

  it("両面カードを登録でき、裏面の特性が変わると side: back のイベントを出す", async () => {
    const { sync } = store();
    const base = snapshot();
    const back = { ...base.front, sourceId: "Back1", slug: "back-slug" };
    const twoFaced = (power: number | null): CardSnapshot => ({
      ...base,
      back: { ...back, power },
      editions: [edition("ed-1", { isDefault: true, back: editionFace("ed-1-back") })],
    });
    expect(types((await sync(twoFaced(null))).decision)).toEqual(["CardRegistered"]);
    const { decision } = await sync(twoFaced(5));
    expect(eventsOf(decision)).toMatchObject([
      { type: "CardCharacteristicsChanged", side: "back", after: { power: 5 } },
    ]);
  });

  it("エディションの sourceId が変わっても、slug で照合して同じ id を保つ", async () => {
    const { sync } = store();
    const first = await sync(snapshot());
    const renamed = edition("ed-1", { isDefault: true });
    const reassigned = { ...renamed, front: { ...renamed.front, sourceId: "ed-1-new" } };
    const { state, decision } = await sync(snapshot({ editions: [reassigned] }));
    expect(types(decision)).toEqual(["CardEditionRevised"]);
    expect(state?.editions.map((e) => e.id)).toEqual(first.state?.editions.map((e) => e.id));
  });

  it("repository が参照やエディションを別の順で返しても、イベントを出さない", async () => {
    const { cards, sync } = store();
    const refs = [
      { kind: "SUMMON", targetSlug: "b" },
      { kind: "MASTERY", targetSlug: "a" },
    ];
    const editions = [edition("ed-1", { isDefault: true }), edition("ed-2")];
    const registered = await sync(snapshot({ references: refs, editions }));
    const stored = registered.state!;
    cards.set(stored.id, {
      ...stored,
      references: stored.references.toReversed(),
      editions: stored.editions.toReversed(),
    });
    const { decision } = await sync(
      snapshot({ references: refs.toReversed(), editions: editions.toReversed() }),
    );
    expect(eventsOf(decision)).toEqual([]);
  });

  it("エディションの面の組がカードの面の組とそろわなければ拒否する", async () => {
    const { sync } = store();
    const base = snapshot();
    const twoFaced: CardSnapshot = {
      ...base,
      back: { ...base.front, sourceId: "Back1", slug: "back-slug" },
    };
    const { decision } = await sync(twoFaced);
    expect(decision).toEqual(rejectedWith("の面の組がカードの面の組とそろわない"));
  });

  it("セットが保存されていなければ、カードを拒否する", async () => {
    const { sync } = store();
    const { decision } = await sync(
      snapshot({ editions: [edition("ed-1", { setSourceId: "unknown" })] }),
    );
    expect(decision).toEqual(rejectedWith("セット unknown が保存されていない"));
  });
});

describe("WithdrawCard", () => {
  it("取り下げると CardWithdrawn、2 回目はイベントなし、取得元に戻ると CardReinstated を出す", async () => {
    const { run, sync } = store();
    const registered = await sync(snapshot());
    const cardId = registered.state!.id;

    const withdraw = () => run(cardId, { type: "WithdrawCard", withdrawnAt: SYNCED_AT });

    const withdrawn = await withdraw();
    expect(types(withdrawn.decision)).toEqual(["CardWithdrawn"]);
    expect(withdrawn.state.withdrawnAt).toEqual(SYNCED_AT);

    expect((await withdraw()).decision).toEqual(unchanged);

    const reinstated = await sync(snapshot());
    expect(types(reinstated.decision)).toEqual(["CardReinstated"]);
    expect(reinstated.state?.withdrawnAt).toBeNull();
  });
});

describe("AttachEditionImage", () => {
  it("画像を結び付けると CardEditionImageAttached を出し、同期しても画像を引き継ぐ", async () => {
    const { run, sync } = store();
    const registered = await sync(snapshot());
    const card = registered.state!;
    const editionId = card.editions[0]!.id;
    const imageId = ImageId(randomUUID());
    const attach = (id: ImageId) =>
      run(card.id, {
        type: "AttachEditionImage",
        editionId,
        side: FaceSide("front"),
        imageId: id,
      });

    const attached = await attach(imageId);
    expect(eventsOf(attached.decision)).toMatchObject([
      { type: "CardEditionImageAttached", imageId },
    ]);
    expect((await attach(imageId)).decision).toEqual(unchanged);
    await expect(attach(ImageId(randomUUID()))).rejects.toThrow("既に画像");

    const resynced = await sync(snapshot());
    expect(eventsOf(resynced.decision)).toEqual([]);
    expect(resynced.state?.editions[0]?.front.imageId).toBe(imageId);
  });

  it("両面のエディションでは、裏面にだけ画像を結び付ける", async () => {
    const { run, sync } = store();
    const base = snapshot();
    const card = (
      await sync({
        ...base,
        back: { ...base.front, sourceId: "Back1", slug: "back-slug" },
        editions: [edition("ed-1", { isDefault: true, back: editionFace("ed-1-back") })],
      })
    ).state!;
    const imageId = ImageId(randomUUID());
    const { state, decision } = await run(card.id, {
      type: "AttachEditionImage",
      editionId: card.editions[0]!.id,
      side: FaceSide("back"),
      imageId,
    });
    expect(eventsOf(decision)).toMatchObject([
      { type: "CardEditionImageAttached", side: "back", imageId },
    ]);
    expect(state.editions[0]).toMatchObject({ front: { imageId: null }, back: { imageId } });
  });

  it("カードにないエディションや面に結び付けようとすると、拒否ではなく例外を投げる", async () => {
    const { run, sync } = store();
    const card = (await sync(snapshot())).state!;
    const attach = (editionId: CardEditionId, side: FaceSide) =>
      run(card.id, { type: "AttachEditionImage", editionId, side, imageId: ImageId(randomUUID()) });
    await expect(attach(card.editions[0]!.id, FaceSide("back"))).rejects.toThrow("面がない");
    await expect(attach(CardEditionId(randomUUID()), FaceSide("front"))).rejects.toThrow(
      "面がない",
    );
  });

  it("保存されていないカードを load すると、例外を投げる", async () => {
    const { run } = store();
    await expect(
      run(CardId(randomUUID()), { type: "WithdrawCard", withdrawnAt: SYNCED_AT }),
    ).rejects.toThrow("保存されていない");
  });
});
