import { CardSetAggregate } from "../../domain/aggregates/card-set/card-set-aggregate.js";
import type { CardSetSnapshot } from "../../domain/aggregates/card-set/commands.js";
import { CardAggregate } from "../../domain/aggregates/card/card-aggregate.js";
import type { CardSnapshot } from "../../domain/aggregates/card/commands.js";
import type { CardOperations } from "../../domain/aggregates/card/operations.js";
import type { IdGenerator } from "../../domain/ports/id-generator.js";
import { OptimisticLockError } from "../../domain/ports/optimistic-lock-error.js";
import { UniqueKeyConflictError } from "../../domain/ports/unique-key-conflict-error.js";
import { selectCardsToWithdraw } from "../../domain/services/select-cards-to-withdraw.js";
import type { CardId } from "../../domain/value-objects/card-id.js";
import type { CardSetId } from "../../domain/value-objects/card-set-id.js";
import { type AggregateRef, type DomainEvent, publish } from "../policies/subscriptions.js";
import type { CatalogSource } from "../ports/catalog-source.js";
import type { Logger } from "../ports/logger.js";
import type { Transaction, UnitOfWork } from "../ports/unit-of-work.js";

export type SyncCatalogDeps = {
  readonly source: CatalogSource;
  readonly unitOfWork: UnitOfWork;
  readonly ids: IdGenerator;
  readonly logger: Logger;
  readonly now: () => Date;
};

/**
 * 集約 1 つ分の結果。conflicted は、読んだ後にほかの処理が保存していたか、一意であるべき値を
 * ほかの行が持っていたので保存しなかった。
 */
type Outcome = "registered" | "changed" | "unchanged" | "rejected" | "conflicted" | "withdrawn";

export type OutcomeCounts = Readonly<Record<Outcome, number>>;

export type SyncCatalogSummary = {
  readonly sets: OutcomeCounts;
  readonly cards: OutcomeCounts;
  /** 形が合わずに飛ばしたカード。 */
  readonly skipped: number;
  /** 取り下げを決めたか。sourceId と slug も読めないカードがあると決めない。 */
  readonly withdrawalsDecided: boolean;
};

/**
 * 取得元の全カードとセットを取り込み、取得元から消えたカードを取り下げる。
 * 集約 1 つごとに 1 つのトランザクションで保存する。版が合わないか一意制約に当たった集約は飛ばして
 * 次の同期に任せ、それ以外の例外はそのまま投げて同期を止める。
 */
export async function syncCatalog(deps: SyncCatalogDeps): Promise<SyncCatalogSummary> {
  const { source, logger } = deps;
  const syncedAt = deps.now();
  const fetched = await source.fetchAll();
  for (const s of fetched.skipped) {
    logger.warn("形が合わないカードを飛ばした", { sourceId: s.sourceId, issues: s.issues });
  }
  logger.info("取得した", { cards: fetched.cards.length, sets: fetched.sets.length });

  const setSourceIds = new Set<string>(fetched.sets.map((s) => s.sourceId));
  const setResults = await sequential(fetched.sets, (snapshot) =>
    syncSet(deps, snapshot, setSourceIds),
  );
  // カードはエディションごとにセットを引くので、同期し終えたセットを手元に置き、DB を引き直さない。
  const setIds = new Map(
    setResults.flatMap((r) => (r.saved === null ? [] : [[r.saved.sourceId, r.saved.id] as const])),
  );

  // value object にすると、規則に合わない 1 枚で同期の全体が止まるので、生の文字列のまま比べる。
  const frontSourceIds = new Set<string>(fetched.includedCards.map((c) => c.sourceId));
  const cardResults = await sequential(fetched.cards, (snapshot) =>
    syncCard(deps, snapshot, syncedAt, frontSourceIds, setIds),
  );

  const withdrawResults = fetched.canDecideWithdrawals
    ? await withdrawCards(deps, syncedAt, frontSourceIds, setIds, fetched.includedCards)
    : [];
  if (!fetched.canDecideWithdrawals) {
    logger.warn("sourceId と slug も読めないカードがあったので、取り下げを決めなかった");
  }

  return {
    sets: count(setResults.map((r) => r.outcome)),
    cards: count([...cardResults, ...withdrawResults]),
    skipped: fetched.skipped.length,
    withdrawalsDecided: fetched.canDecideWithdrawals,
  };
}

async function syncSet(
  deps: SyncCatalogDeps,
  snapshot: CardSetSnapshot,
  setSourceIds: ReadonlySet<string>,
): Promise<{ outcome: Outcome; saved: { sourceId: string; id: CardSetId } | null }> {
  const label = `セット ${snapshot.sourceId}`;
  const result = await inUnit(deps, label, async (tx) => {
    const decision = await CardSetAggregate.execute(
      { type: "SyncCardSet", snapshot },
      {
        findBySourceId: (s) => tx.cardSets.findBySourceId(s),
        findByPrefix: (p) => tx.cardSets.findByPrefix(p),
        isInCurrentFetch: async (s) => setSourceIds.has(s),
        newCardSetId: () => deps.ids.newCardSetId(),
      },
    );
    const outcome = await apply(deps, tx, label, decision, ({ aggregate: { state } }) => ({
      ref: { type: "card_set", id: state.id },
      save: () => tx.cardSets.save(state),
    }));
    return { outcome, state: decision.kind === "accepted" ? decision.aggregate.state : null };
  });
  if (result === "conflicted") return { outcome: "conflicted", saved: null };
  const saved =
    result.state === null ? null : { sourceId: result.state.sourceId, id: result.state.id };
  return { outcome: result.outcome, saved };
}

async function syncCard(
  deps: SyncCatalogDeps,
  snapshot: CardSnapshot,
  syncedAt: Date,
  frontSourceIds: ReadonlySet<string>,
  setIds: ReadonlyMap<string, CardSetId>,
): Promise<Outcome> {
  const label = `カード ${snapshot.front.sourceId}`;
  return await inUnit(deps, label, async (tx) => {
    const decision = await CardAggregate.execute(
      { type: "SyncCard", snapshot, syncedAt },
      cardOperations(deps, tx, frontSourceIds, setIds),
    );
    return await apply(deps, tx, label, decision, ({ aggregate }) => cardTarget(tx, aggregate));
  });
}

function cardOperations(
  deps: SyncCatalogDeps,
  tx: Transaction,
  frontSourceIds: ReadonlySet<string>,
  setIds: ReadonlyMap<string, CardSetId>,
): CardOperations {
  return {
    findById: (id) => tx.cards.findById(id),
    findByFrontSourceId: (s) => tx.cards.findByFrontSourceId(s),
    findByFrontSlug: (s) => tx.cards.findByFrontSlug(s),
    isInCurrentFetch: async (s) => frontSourceIds.has(s),
    // 同期で拒否されたセットは手元にないが、前の同期で保存したものは DB にある。
    findSetIdBySourceId: async (s) => setIds.get(s) ?? (await tx.cardSets.findIdBySourceId(s)),
    newCardId: () => deps.ids.newCardId(),
    newCardEditionId: () => deps.ids.newCardEditionId(),
  };
}

/** 取得元から消えたカードを選び、1 枚ずつ取り下げる。 */
async function withdrawCards(
  deps: SyncCatalogDeps,
  withdrawnAt: Date,
  frontSourceIds: ReadonlySet<string>,
  setIds: ReadonlyMap<string, CardSetId>,
  includedCards: readonly { readonly slug: string }[],
): Promise<Outcome[]> {
  const stored = await deps.unitOfWork.run((tx) => tx.cards.listSourceKeys());
  const cardIds = selectCardsToWithdraw(
    {
      kind: "complete",
      frontSourceIds,
      frontSlugs: new Set(includedCards.map((c) => c.slug)),
    },
    stored,
  );
  return await sequential(cardIds, (cardId: CardId) => {
    const label = `カード ${cardId}`;
    return inUnit(deps, label, async (tx) => {
      const card = await CardAggregate.load(
        cardId,
        cardOperations(deps, tx, frontSourceIds, setIds),
      );
      const decision = card.execute({ type: "WithdrawCard", withdrawnAt });
      return await apply(deps, tx, label, decision, () => cardTarget(tx, card));
    });
  });
}

type Target = { readonly ref: AggregateRef; readonly save: () => Promise<void> };

function cardTarget(tx: Transaction, card: CardAggregate): Target {
  return { ref: { type: "card", id: card.state.id }, save: () => tx.cards.save(card.state) };
}

/**
 * 集約の判断を保存する。拒否なら理由を残して保存せず、イベントがあれば状態を書き、イベントから仕事を積む。
 * target は accepted でイベントがあるときだけ呼ぶ。
 */
async function apply<
  A extends { readonly kind: "accepted"; readonly events: readonly DomainEvent[] },
>(
  deps: SyncCatalogDeps,
  tx: Transaction,
  label: string,
  decision: A | { readonly kind: "rejected"; readonly reason: string },
  target: (accepted: A) => Target,
): Promise<Outcome> {
  if (decision.kind === "rejected") {
    deps.logger.warn(`${label} を拒否した`, { reason: decision.reason });
    return "rejected";
  }
  if (decision.events.length === 0) return "unchanged";
  const { ref, save } = target(decision);
  await save();
  await publish(tx, deps.logger, ref, decision.events);
  const types = decision.events.map((e) => e.type);
  if (types.some((t) => t.endsWith("Registered"))) return "registered";
  if (types.includes("CardWithdrawn")) return "withdrawn";
  return "changed";
}

/**
 * 1 つのトランザクションで work を動かす。版が合わないか一意制約に当たったら、warn に記録して
 * "conflicted" を返し、次の同期に任せる。
 */
async function inUnit<T>(
  deps: SyncCatalogDeps,
  label: string,
  work: (tx: Transaction) => Promise<T>,
): Promise<T | "conflicted"> {
  try {
    return await deps.unitOfWork.run(work);
  } catch (error) {
    if (!(error instanceof OptimisticLockError || error instanceof UniqueKeyConflictError)) {
      throw error;
    }
    deps.logger.warn(`${label} を保存せずに飛ばした`, { error: error.message });
    return "conflicted";
  }
}

/** items を 1 つずつ、前の f が終わってから f に通す。 */
async function sequential<T, R>(items: readonly T[], f: (item: T) => Promise<R>): Promise<R[]> {
  return await items.reduce<Promise<R[]>>(
    async (done, item) => [...(await done), await f(item)],
    Promise.resolve([]),
  );
}

function count(outcomes: readonly Outcome[]): OutcomeCounts {
  const of = (o: Outcome) => outcomes.filter((x) => x === o).length;
  return {
    registered: of("registered"),
    changed: of("changed"),
    unchanged: of("unchanged"),
    rejected: of("rejected"),
    conflicted: of("conflicted"),
    withdrawn: of("withdrawn"),
  };
}
