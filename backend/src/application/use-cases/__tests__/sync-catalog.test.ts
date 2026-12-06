import { randomUUID } from "node:crypto";

import { describe, expect, it } from "vitest";

import type { CardSetSnapshot } from "../../../domain/aggregates/card-set/commands.js";
import type { CardSet } from "../../../domain/aggregates/card-set/entities/card-set.js";
import { hasFaceKey } from "../../../domain/aggregates/card/__tests__/helpers/face-keys.js";
import type {
  CardEditionSnapshot,
  CardSnapshot,
} from "../../../domain/aggregates/card/commands.js";
import type { Card } from "../../../domain/aggregates/card/entities/card.js";
import type { StoredCardKey } from "../../../domain/ports/card-repository.js";
import { OptimisticLockError } from "../../../domain/ports/optimistic-lock-error.js";
import { UniqueKeyConflictError } from "../../../domain/ports/unique-key-conflict-error.js";
import { BoardId } from "../../../domain/value-objects/board-id.js";
import { CanvasId } from "../../../domain/value-objects/canvas-id.js";
import { CardEditionId } from "../../../domain/value-objects/card-edition-id.js";
import { CardId } from "../../../domain/value-objects/card-id.js";
import { CardSetId } from "../../../domain/value-objects/card-set-id.js";
import { ImageId } from "../../../domain/value-objects/image-id.js";
import { ATTACH_EDITION_IMAGES } from "../../policies/subscriptions.js";
import type { CatalogFetch } from "../../ports/catalog-source.js";
import type { JobRequest } from "../../ports/job-queue.js";
import type { Transaction, UnitOfWork } from "../../ports/unit-of-work.js";
import { syncCatalog } from "../sync-catalog.js";

const silent = { info: () => {}, warn: () => {}, error: () => {} };
const ids = {
  newBoardId: () => BoardId(randomUUID()),
  newCanvasId: () => CanvasId(randomUUID()),
  newCardId: () => CardId(randomUUID()),
  newCardEditionId: () => CardEditionId(randomUUID()),
  newCardSetId: () => CardSetId(randomUUID()),
  newImageId: () => ImageId(randomUUID()),
};
const SYNCED_AT = new Date("2026-11-28T00:00:00Z");

function setSnapshot(sourceId: string, overrides: Partial<CardSetSnapshot> = {}): CardSetSnapshot {
  return {
    sourceId,
    prefix: `P-${sourceId}`,
    name: `Set ${sourceId}`,
    language: "EN",
    releaseDate: "2024-01-24",
    sourceUpdatedAt: new Date("2025-01-18T00:00:00Z"),
    ...overrides,
  };
}

function edition(sourceId: string, setSourceId = "set-1"): CardEditionSnapshot {
  return {
    setSourceId,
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

function cardSnapshot(sourceId: string, overrides: Partial<CardSnapshot> = {}): CardSnapshot {
  return {
    front: {
      sourceId,
      slug: `${sourceId}-slug`,
      name: `Card ${sourceId}`,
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
    editions: [edition(`${sourceId}-ed`)],
    ...overrides,
  };
}

const front = (c: CardSnapshot) => ({ sourceId: c.front.sourceId, slug: c.front.slug });

/** 取得元が返す内容。含まれたカードは、既定では取り込むカードと同じにする。 */
function catalog(
  sets: readonly CardSetSnapshot[],
  cards: readonly CardSnapshot[],
  overrides: Partial<CatalogFetch> = {},
): CatalogFetch {
  return {
    sets,
    cards,
    includedCards: cards.map(front),
    skipped: [],
    canDecideWithdrawals: true,
    ...overrides,
  };
}

/** 同期をまたいで残る、メモリ上の DB。 */
function memoryDb() {
  return { sets: new Map<string, CardSet>(), cards: new Map<string, Card>() };
}

type Db = ReturnType<typeof memoryDb>;

type Hooks = {
  /** 保存の直前に呼ぶ。例外を投げると、repository の save がその例外を投げたことになる。 */
  readonly beforeSave?: (row: CardSet | Card) => void;
  /** 取り下げの判定のためにカードの一覧を読んだ直後に呼ぶ。ほかの処理が書き換えたことにする。 */
  readonly afterListSourceKeys?: (db: Db) => void;
};

/**
 * db の上で動く unit of work。save は repository と同じく、版が 0 なら版 1 で足し、
 * それ以外は保存済みの版と合うときだけ版を 1 上げて書き換える。
 */
function unitOfWork(db: Db, record: Recorded, hooks: Hooks): UnitOfWork {
  const saveRow = <T extends CardSet | Card>(rows: Map<string, T>, row: T, type: string) => {
    hooks.beforeSave?.(row);
    const stored = rows.get(row.id);
    if (row.version !== (stored?.version ?? 0)) {
      throw new OptimisticLockError(type, row.id, row.version);
    }
    rows.set(row.id, { ...row, version: row.version + 1 });
  };
  const setBySourceId = (s: string) => [...db.sets.values()].find((x) => x.sourceId === s) ?? null;
  const tx: Transaction = {
    cardSets: {
      findBySourceId: async (s) => setBySourceId(s),
      findByPrefix: async (p) => [...db.sets.values()].find((x) => x.prefix === p) ?? null,
      findIdBySourceId: async (s) => {
        record.setIdLookups.push(s);
        return setBySourceId(s)?.id ?? null;
      },
      save: async (s) => saveRow(db.sets, s, "card_set"),
    },
    cards: {
      findById: async (id) => db.cards.get(id) ?? null,
      findByFrontSourceId: async (s) =>
        [...db.cards.values()].find((c) => c.front.sourceId === s) ?? null,
      findByFrontSlug: async (s) => [...db.cards.values()].find((c) => c.front.slug === s) ?? null,
      findIdsByFaceKeys: async (keys) =>
        [...db.cards.values()].filter((c) => hasFaceKey(c, keys)).map((c) => c.id),
      listSourceKeys: async () => {
        const keys: StoredCardKey[] = [...db.cards.values()].map((c) => ({
          id: c.id,
          frontSourceId: c.front.sourceId,
          frontSlug: c.front.slug,
          withdrawn: c.withdrawnAt !== null,
        }));
        hooks.afterListSourceKeys?.(db);
        return keys;
      },
      save: async (c) => saveRow(db.cards, c, "card"),
    },
    boards: {
      findById: async () => {
        throw new Error("同期はボードを読まない");
      },
      save: async () => {
        throw new Error("同期はボードを保存しない");
      },
      remove: async () => {
        throw new Error("同期はボードを消さない");
      },
    },
    images: {
      findById: async () => {
        throw new Error("同期は画像を読まない");
      },
      save: async () => {
        throw new Error("同期は画像を保存しない");
      },
    },
    jobs: { enqueue: async (jobs) => void record.enqueued.push(...jobs) },
  };
  return { run: (work) => work(tx) };
}

/** 1 回の同期が積んだ仕事と、カードのエディションのセットを DB で引いた sourceId。 */
type Recorded = { readonly enqueued: JobRequest[]; readonly setIdLookups: string[] };

/** db に対して 1 回同期し、結果と、その同期が積んだ仕事などを返す。 */
async function sync(db: Db, fetched: CatalogFetch, hooks: Hooks = {}) {
  const record: Recorded = { enqueued: [], setIdLookups: [] };
  const summary = await syncCatalog({
    source: { fetchAll: async () => fetched },
    unitOfWork: unitOfWork(db, record, hooks),
    ids,
    logger: silent,
    now: () => SYNCED_AT,
  });
  return { summary, ...record };
}

const none = { registered: 0, changed: 0, unchanged: 0, rejected: 0, conflicted: 0, withdrawn: 0 };

const cardOf = (db: Db, sourceId: string) =>
  [...db.cards.values()].find((c) => c.front.sourceId === sourceId);

const setOf = (db: Db, sourceId: string) =>
  [...db.sets.values()].find((s) => s.sourceId === sourceId);

/** 保存の直前に、sourceId のセットかカードのときだけ error を投げる。 */
const failSaving =
  (sourceId: string, error: Error): Hooks["beforeSave"] =>
  (row) => {
    const rowSourceId = "front" in row ? row.front.sourceId : row.sourceId;
    if (rowSourceId === sourceId) throw error;
  };

describe("syncCatalog", () => {
  it("初めての同期では、セットとカードを登録し、カードごとに全エディションの画像の仕事を積む", async () => {
    const db = memoryDb();
    const { summary, enqueued, setIdLookups } = await sync(
      db,
      catalog([setSnapshot("set-1")], [cardSnapshot("A"), cardSnapshot("B")]),
    );

    // この同期で保存したセットは手元の id を使い、DB を引き直さない。
    expect(setIdLookups).toEqual([]);
    expect(summary).toEqual({
      sets: { ...none, registered: 1 },
      cards: { ...none, registered: 2 },
      skipped: 0,
      withdrawalsDecided: true,
    });
    const a = cardOf(db, "A")!;
    const b = cardOf(db, "B")!;
    expect(a.editions.map((e) => e.setId)).toEqual([setOf(db, "set-1")!.id]);
    expect(enqueued).toEqual([
      { kind: ATTACH_EDITION_IMAGES, payload: { cardId: a.id, editionId: null } },
      { kind: ATTACH_EDITION_IMAGES, payload: { cardId: b.id, editionId: null } },
    ]);
  });

  it("前回と同じものは保存せず unchanged に数え、変わったものだけを保存して changed に数える", async () => {
    const db = memoryDb();
    await sync(db, catalog([setSnapshot("set-1")], [cardSnapshot("A"), cardSnapshot("B")]));

    const { summary, enqueued } = await sync(
      db,
      catalog(
        [setSnapshot("set-1", { name: "Renamed" })],
        [cardSnapshot("A"), cardSnapshot("B", { editions: [edition("B-ed"), edition("B-ed2")] })],
      ),
    );

    expect(summary.sets).toEqual({ ...none, changed: 1 });
    expect(summary.cards).toEqual({ ...none, unchanged: 1, changed: 1 });
    expect(setOf(db, "set-1")).toMatchObject({ name: "Renamed", version: 2 });
    expect(cardOf(db, "A")!.version).toBe(1);
    const b = cardOf(db, "B")!;
    expect(b.version).toBe(2);
    const added = b.editions.find((e) => e.front.sourceId === "B-ed2")!;
    expect(added.id).toEqual(expect.any(String));
    expect(added.id).not.toBe(b.editions.find((e) => e.front.sourceId === "B-ed")!.id);
    // 足したエディションの画像の仕事だけを積む。
    expect(enqueued).toEqual([
      { kind: ATTACH_EDITION_IMAGES, payload: { cardId: b.id, editionId: added.id } },
    ]);
  });

  it("規則に合わないセットは拒否し、保存済みでなければ、そのセットのカードも拒否する", async () => {
    const db = memoryDb();
    const { summary, enqueued } = await sync(
      db,
      catalog([setSnapshot("set-1", { releaseDate: "2024-02-30" })], [cardSnapshot("A")]),
    );

    expect(summary.sets).toEqual({ ...none, rejected: 1 });
    expect(summary.cards).toEqual({ ...none, rejected: 1 });
    expect([db.sets.size, db.cards.size, enqueued.length]).toEqual([0, 0, 0]);
  });

  it("今回拒否したセットでも、前の同期で保存していれば、カードは保存済みのセットに結び付ける", async () => {
    const db = memoryDb();
    await sync(db, catalog([setSnapshot("set-1")], [cardSnapshot("A")]));
    const stored = setOf(db, "set-1")!;

    const { summary, setIdLookups } = await sync(
      db,
      catalog(
        [setSnapshot("set-1", { releaseDate: "2024-02-30" })],
        [cardSnapshot("A", { editions: [edition("A-ed"), edition("A-ed2")] })],
      ),
    );

    expect(setIdLookups).toEqual(["set-1", "set-1"]);
    expect(summary.sets).toEqual({ ...none, rejected: 1 });
    expect(summary.cards).toEqual({ ...none, changed: 1 });
    expect(setOf(db, "set-1")).toEqual(stored);
    expect(cardOf(db, "A")!.editions.map((e) => e.setId)).toEqual([stored.id, stored.id]);
  });

  describe("取得元が id を振り直したかを、今回の取得に元の sourceId が残っているかで決める", () => {
    it("元の sourceId が残っていなければ、略号や slug で照合して同じ id のまま changed に数える", async () => {
      const db = memoryDb();
      await sync(db, catalog([setSnapshot("set-1")], [cardSnapshot("A")]));
      const set = setOf(db, "set-1")!;
      const card = cardOf(db, "A")!;

      const { summary } = await sync(
        db,
        catalog(
          [setSnapshot("set-new", { prefix: "P-set-1" })],
          [
            cardSnapshot("A-new", {
              front: { ...cardSnapshot("A").front, sourceId: "A-new" },
              editions: [edition("A-ed", "set-new")],
            }),
          ],
        ),
      );

      expect(summary.sets).toEqual({ ...none, changed: 1 });
      expect(summary.cards).toEqual({ ...none, changed: 1 });
      expect(setOf(db, "set-new")!.id).toBe(set.id);
      expect(cardOf(db, "A-new")!.id).toBe(card.id);
    });

    it("元の sourceId が残っていれば、略号や slug が重なった別のものとして拒否する", async () => {
      const db = memoryDb();
      await sync(db, catalog([setSnapshot("set-1")], [cardSnapshot("A")]));

      const { summary } = await sync(
        db,
        catalog(
          [setSnapshot("set-1"), setSnapshot("set-2", { prefix: "P-set-1" })],
          [
            cardSnapshot("A"),
            cardSnapshot("C", { front: { ...cardSnapshot("C").front, slug: "A-slug" } }),
          ],
        ),
      );

      expect(summary.sets).toEqual({ ...none, unchanged: 1, rejected: 1 });
      expect(summary.cards).toEqual({ ...none, unchanged: 1, rejected: 1 });
      expect([db.sets.size, db.cards.size]).toEqual([1, 1]);
    });

    it("形が合わずに飛ばしたカードも、今回の取得に残っているとみなす", async () => {
      const db = memoryDb();
      await sync(db, catalog([setSnapshot("set-1")], [cardSnapshot("A")]));
      const c = cardSnapshot("C", { front: { ...cardSnapshot("C").front, slug: "A-slug" } });

      const { summary } = await sync(
        db,
        catalog([setSnapshot("set-1")], [c], {
          includedCards: [front(cardSnapshot("A")), front(c)],
          skipped: [{ sourceId: "A", issues: "name がない" }],
        }),
      );

      expect(summary.cards).toEqual({ ...none, rejected: 1 });
      expect(summary.skipped).toBe(1);
      // 飛ばしたカードは取り下げない。
      expect(cardOf(db, "A")!.withdrawnAt).toBeNull();
    });
  });

  describe("取り下げ", () => {
    it("取得元から消えたカードを、同期を始めた時刻で取り下げて withdrawn に数え、次の同期では数えない", async () => {
      const db = memoryDb();
      await sync(db, catalog([setSnapshot("set-1")], [cardSnapshot("A"), cardSnapshot("B")]));
      const onlyA = catalog([setSnapshot("set-1")], [cardSnapshot("A")]);

      const { summary, enqueued } = await sync(db, onlyA);

      expect(summary.cards).toEqual({ ...none, unchanged: 1, withdrawn: 1 });
      expect(cardOf(db, "B")!.withdrawnAt).toEqual(SYNCED_AT);
      expect(cardOf(db, "A")!.withdrawnAt).toBeNull();
      expect(enqueued).toEqual([]);
      expect((await sync(db, onlyA)).summary.cards).toEqual({ ...none, unchanged: 1 });
    });

    it("sourceId が取得から消えても、slug が残っているカードは取り下げない", async () => {
      const db = memoryDb();
      await sync(db, catalog([setSnapshot("set-1")], [cardSnapshot("A")]));

      // 取得元が id を振り直したうえに形が合わず、取り込めなかったカード。
      const { summary } = await sync(
        db,
        catalog([setSnapshot("set-1")], [], {
          includedCards: [{ sourceId: "A-new", slug: "A-slug" }],
          skipped: [{ sourceId: "A-new", issues: "name がない" }],
        }),
      );

      expect(summary.cards).toEqual(none);
      expect(cardOf(db, "A")!.withdrawnAt).toBeNull();
    });

    it("sourceId と slug も読めないカードがあれば、取り下げを決めない", async () => {
      const db = memoryDb();
      await sync(db, catalog([setSnapshot("set-1")], [cardSnapshot("A"), cardSnapshot("B")]));

      const { summary } = await sync(
        db,
        catalog([setSnapshot("set-1")], [cardSnapshot("A")], {
          skipped: [{ sourceId: "(不明)", issues: "id がない" }],
          canDecideWithdrawals: false,
        }),
      );

      expect(summary).toMatchObject({
        cards: { ...none, unchanged: 1 },
        skipped: 1,
        withdrawalsDecided: false,
      });
      expect(cardOf(db, "B")!.withdrawnAt).toBeNull();
    });

    it("一覧を読んだ後にほかの処理が取り下げていれば、取り下げ直さず unchanged に数える", async () => {
      const db = memoryDb();
      await sync(db, catalog([setSnapshot("set-1")], [cardSnapshot("A"), cardSnapshot("B")]));
      const elsewhere = new Date("2026-11-27T00:00:00Z");

      const { summary } = await sync(db, catalog([setSnapshot("set-1")], [cardSnapshot("A")]), {
        afterListSourceKeys: (d) => {
          const b = cardOf(d, "B")!;
          d.cards.set(b.id, { ...b, version: b.version + 1, withdrawnAt: elsewhere });
        },
      });

      expect(summary.cards).toEqual({ ...none, unchanged: 2 });
      expect(cardOf(db, "B")!.withdrawnAt).toEqual(elsewhere);
    });

    it("取り下げの保存がぶつかったカードは conflicted に数える", async () => {
      const db = memoryDb();
      await sync(db, catalog([setSnapshot("set-1")], [cardSnapshot("A"), cardSnapshot("B")]));

      const { summary } = await sync(db, catalog([setSnapshot("set-1")], [cardSnapshot("A")]), {
        beforeSave: failSaving("B", new OptimisticLockError("card", "B", 1)),
      });

      expect(summary.cards).toEqual({ ...none, unchanged: 1, conflicted: 1 });
      expect(cardOf(db, "B")!.withdrawnAt).toBeNull();
    });
  });

  describe("保存がほかの処理とぶつかったとき", () => {
    it("読んだ後にほかの処理が保存していたカードは、保存も仕事も積まずに conflicted に数え、残りを続ける", async () => {
      const db = memoryDb();
      await sync(db, catalog([setSnapshot("set-1")], [cardSnapshot("A"), cardSnapshot("B")]));
      const withAddedEdition = (s: string) =>
        cardSnapshot(s, { editions: [edition(`${s}-ed`), edition(`${s}-ed2`)] });

      const { summary, enqueued } = await sync(
        db,
        catalog([setSnapshot("set-1")], [withAddedEdition("A"), withAddedEdition("B")]),
        { beforeSave: failSaving("A", new OptimisticLockError("card", "A", 1)) },
      );

      expect(summary.cards).toEqual({ ...none, changed: 1, conflicted: 1 });
      expect(cardOf(db, "A")!.editions).toHaveLength(1);
      const b = cardOf(db, "B")!;
      expect(b.editions).toHaveLength(2);
      expect(enqueued.map((j) => j.payload.cardId)).toEqual([b.id]);
    });

    it("同じセットをほかの処理が先に登録していれば conflicted に数え、カードはそのセットに結び付ける", async () => {
      const db = memoryDb();
      const elsewhereId = CardSetId(randomUUID());
      const { summary } = await sync(db, catalog([setSnapshot("set-1")], [cardSnapshot("A")]), {
        beforeSave: (row) => {
          if ("front" in row) return;
          // 一意制約に当たる直前に、ほかの処理が同じセットを登録したことにする。
          db.sets.set(elsewhereId, { ...row, id: elsewhereId, version: 1 });
          throw new UniqueKeyConflictError("card_sets_source_id_key");
        },
      });

      expect(summary.sets).toEqual({ ...none, conflicted: 1 });
      expect(summary.cards).toEqual({ ...none, registered: 1 });
      expect(cardOf(db, "A")!.editions.map((e) => e.setId)).toEqual([elsewhereId]);
    });

    it("ぶつかったのでない例外は、同期を止めてそのまま投げる", async () => {
      const db = memoryDb();
      const broken = new Error("DB が落ちた");

      await expect(
        sync(db, catalog([setSnapshot("set-1")], [cardSnapshot("A"), cardSnapshot("B")]), {
          beforeSave: failSaving("A", broken),
        }),
      ).rejects.toBe(broken);
      expect(db.cards.size).toBe(0);
    });
  });
});
