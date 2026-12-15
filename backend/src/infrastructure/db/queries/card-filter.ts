import {
  and,
  arrayOverlaps,
  eq,
  exists,
  gte,
  inArray,
  isNull,
  lte,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";

import type {
  AllOfAny,
  CardFilter,
  NumberRange,
} from "../../../application/queries/catalog-queries.js";
import type { Tx } from "../client.js";
import { cardEditionFaces, cardEditions, cardFaces, cardSets, cards } from "../schema.js";

/**
 * 名前の中の語と探す文字列の似かた（pg_trgm の word_similarity）が、これ以上なら似ているとみなす。
 * 決めた根拠は docs/catalog-search.md にある。
 */
const WORD_SIMILARITY_THRESHOLD = 0.5;

/** 面の名前が name をどれだけ表しているか。絞り込みと並べる順の両方に使う。 */
export function nameMatch(name: string) {
  return {
    contains: includes(cardFaces.name, name),
    similarity: sql`word_similarity(${name}, ${cardFaces.name})`,
  };
}

/** 1 つの cardFaces の行が、面の条件をすべて満たすか。条件がなければ undefined。 */
export function faceCondition(filter: CardFilter): SQL | undefined {
  return and(
    filter.name === undefined ? undefined : isNamedLike(filter.name),
    filter.text === undefined ? undefined : includes(cardFaces.effectRaw, filter.text),
    allOfAny(cardFaces.elements, filter.element),
    allOfAny(cardFaces.classes, filter.class),
    allOfAny(cardFaces.types, filter.type),
    allOfAny(cardFaces.subtypes, filter.subtype),
    filter.costType === undefined ? undefined : inArray(cardFaces.costType, [...filter.costType]),
    filter.cost === "X" ? eq(cardFaces.costIsX, true) : within(cardFaces.costValue, filter.cost),
    within(cardFaces.level, filter.level),
    within(cardFaces.life, filter.life),
    within(cardFaces.power, filter.power),
    within(cardFaces.durability, filter.durability),
    filter.speed === undefined ? undefined : inArray(cardFaces.speed, [...filter.speed]),
  );
}

/** cards の行が、エディションの条件をすべて満たすエディションを持つか。条件がなければ undefined。 */
export function editionCondition(tx: Tx, filter: CardFilter): SQL | undefined {
  const conditions = and(
    filter.set === undefined
      ? undefined
      : inArray(
          sql`lower(${cardSets.prefix})`,
          filter.set.map((prefix) => prefix.toLowerCase()),
        ),
    filter.rarity === undefined ? undefined : inArray(cardEditions.rarity, [...filter.rarity]),
    filter.illustrator === undefined
      ? undefined
      : exists(
          tx
            .select({ one: sql`1` })
            .from(cardEditionFaces)
            .where(
              and(
                eq(cardEditionFaces.editionId, cardEditions.id),
                includes(cardEditionFaces.illustrator, filter.illustrator),
              ),
            ),
        ),
  );
  if (conditions === undefined) return undefined;
  return exists(
    tx
      .select({ one: sql`1` })
      .from(cardEditions)
      .innerJoin(cardSets, eq(cardSets.id, cardEditions.setId))
      .where(and(eq(cardEditions.cardId, cards.id), isNull(cardEditions.withdrawnAt), conditions)),
  );
}

function isNamedLike(name: string): SQL | undefined {
  const { contains, similarity } = nameMatch(name);
  return or(contains, sql`${similarity} >= ${WORD_SIMILARITY_THRESHOLD}`);
}

/** LIKE は part の % と _ を特別な文字として読むので、strpos で含むかを見る。 */
function includes(column: AnyPgColumn, part: string): SQL {
  return sql`strpos(lower(${column}), lower(${part})) > 0`;
}

function allOfAny(column: AnyPgColumn, groups: AllOfAny<string> | undefined): SQL | undefined {
  return and(...(groups ?? []).map((group) => arrayOverlaps(column, [...group])));
}

function within(column: AnyPgColumn, range: NumberRange | undefined): SQL | undefined {
  if (range === undefined) return undefined;
  return and(
    range.min === null ? undefined : gte(column, range.min),
    range.max === null ? undefined : lte(column, range.max),
  );
}
