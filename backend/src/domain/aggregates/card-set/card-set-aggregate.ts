import { isDeepStrictEqual } from "node:util";

import { CalendarDate } from "../../value-objects/calendar-date.js";
import { CardSetLanguage } from "../../value-objects/card-set-language.js";
import { CardSetName } from "../../value-objects/card-set-name.js";
import { CardSetPrefix } from "../../value-objects/card-set-prefix.js";
import { CardSetSourceId } from "../../value-objects/card-set-source-id.js";
import { ensure } from "../../value-objects/utils/rule-violation.js";
import { assertNever } from "../assert-never.js";
import { type BoundDecision, decide } from "../decision.js";
import type { CardSetFactoryCommand, CardSetSnapshot, SyncCardSet } from "./commands.js";
import type { CardSet } from "./entities/card-set.js";
import type { CardSetEvent } from "./events.js";
import type { CardSetOperations } from "./operations.js";

/**
 * カードを収録したセットを扱う集約。1 つのインスタンスは、作られたときから 1 つのセットに結び付く。
 * どのセットかは static な execute の照合で決まる。保存済みのセットに送るコマンドがまだないので、
 * インスタンスの execute と load は持たない。
 */
export class CardSetAggregate {
  readonly #state: CardSet;

  private constructor(state: CardSet) {
    this.#state = state;
  }

  get state(): CardSet {
    return this.#state;
  }

  static async execute(
    command: CardSetFactoryCommand,
    ops: CardSetOperations,
  ): Promise<BoundDecision<CardSetAggregate, CardSetEvent>> {
    const { type } = command;
    switch (type) {
      case "SyncCardSet":
        return await CardSetAggregate.#sync(command, ops);
      /* v8 ignore next -- @preserve 網羅は型検査で確かめるので、実行時には来ない */
      default:
        return assertNever(type);
    }
  }

  /**
   * 取得元のセット 1 つ分を保存済みのセットと照合する。見つからなければ CardSetRegistered で新しいセットを作り、
   * 同じなら空の events、違えば CardSetRevised を返す。
   */
  static async #sync(
    command: SyncCardSet,
    ops: CardSetOperations,
  ): Promise<BoundDecision<CardSetAggregate, CardSetEvent>> {
    return await decide(async () => {
      const parsed = parseSnapshot(command.snapshot);
      const existing = await findExisting(parsed, ops);
      const next: CardSet = {
        id: existing?.id ?? ops.newCardSetId(),
        version: existing?.version ?? 0,
        ...parsed,
      };
      if (existing === null) {
        return {
          aggregate: new CardSetAggregate(next),
          events: [{ type: "CardSetRegistered", cardSetId: next.id }],
        };
      }
      if (isDeepStrictEqual(next, existing)) {
        return { aggregate: new CardSetAggregate(existing), events: [] };
      }
      return {
        aggregate: new CardSetAggregate(next),
        events: [{ type: "CardSetRevised", cardSetId: next.id, before: existing, after: next }],
      };
    });
  }
}

/**
 * sourceId で探し、見つからなければ略号で探す（取得元が id を振り直したとき）。略号で見つけたセットの
 * 元の sourceId が今回の取得にも残っていれば、略号が重なった別のセットなので拒否する。
 */
async function findExisting(
  parsed: ParsedCardSet,
  ops: CardSetOperations,
): Promise<CardSet | null> {
  const bySourceId = await ops.findBySourceId(parsed.sourceId);
  if (bySourceId !== null) return bySourceId;

  const byPrefix = await ops.findByPrefix(parsed.prefix);
  if (byPrefix !== null) {
    ensure(
      !(await ops.isInCurrentFetch(byPrefix.sourceId)),
      `略号 ${parsed.prefix} のセットは sourceId ${byPrefix.sourceId} で既にあり、その sourceId も今回の取得に残っている`,
    );
  }
  return byPrefix;
}

type ParsedCardSet = Omit<CardSet, "id" | "version">;

/** 取得元のセット 1 つ分を value object に変える。規則に合わなければ RuleViolation を投げる。 */
function parseSnapshot(snapshot: CardSetSnapshot): ParsedCardSet {
  return {
    sourceId: CardSetSourceId(snapshot.sourceId),
    prefix: CardSetPrefix(snapshot.prefix),
    name: CardSetName(snapshot.name),
    language: CardSetLanguage(snapshot.language),
    releaseDate: snapshot.releaseDate === null ? null : CalendarDate(snapshot.releaseDate),
    sourceUpdatedAt: snapshot.sourceUpdatedAt,
  };
}
