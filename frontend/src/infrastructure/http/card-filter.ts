import type { InferRequestType } from "hono/client";

import type { CardCharacteristics } from "@/domain/value-objects/card-characteristics";
import { type Element, ELEMENTS } from "@/domain/value-objects/element";
import type { backend } from "@/infrastructure/http/backend";

// 条件の書き方は backend/docs/catalog-search.md にある。

export type CardClass = CardCharacteristics["classes"][number];
export type CardType = CardCharacteristics["types"][number];
export type CostType = CardCharacteristics["cost"]["type"];
export type CardSpeed = NonNullable<CardCharacteristics["speed"]>;

// backend は値の一覧を公開しないので、ここに持つ。Record にするのは、backend が値を足したときに型検査で気づくため
const CLASSES = {
  ASSASSIN: true,
  CLERIC: true,
  GUARDIAN: true,
  MAGE: true,
  RANGER: true,
  SPIRIT: true,
  TAMER: true,
  WARRIOR: true,
  ANOMALY: true,
} satisfies Record<CardClass, true>;

const TYPES = {
  ACTION: true,
  ALLY: true,
  ATTACK: true,
  CHAMPION: true,
  DOMAIN: true,
  ITEM: true,
  MASTERY: true,
  PHANTASIA: true,
  WEAPON: true,
  STATUS: true,
  "GREATER BOON": true,
  "LESSER BOON": true,
  REGALIA: true,
  UNIQUE: true,
  TOKEN: true,
  UNLOCKABLE: true,
} satisfies Record<CardType, true>;

const COST_TYPES = { memory: true, reserve: true, aria: true, none: true } satisfies Record<
  CostType,
  true
>;

const SPEEDS = { fast: true, slow: true } satisfies Record<CardSpeed, true>;

const keysOf = <K extends string>(record: Record<K, unknown>) => Object.keys(record) as K[];

/** 選択肢に並べる値。並びはこの順。 */
export const CHOICES = {
  element: ELEMENTS,
  class: keysOf(CLASSES),
  type: keysOf(TYPES),
  costType: keysOf(COST_TYPES),
  speed: keysOf(SPEEDS),
};

/** 取得元のレアリティの番号と略称。番号に上限はないので、ない番号は呼ぶ側が番号のまま出す。 */
export const RARITY_NAMES: Readonly<Record<number, string>> = {
  1: "C",
  2: "U",
  3: "R",
  4: "SR",
  5: "UR",
  6: "PR",
  7: "CSR",
  8: "CUR",
  9: "CPR",
};

/** 数の範囲。打った文字列のまま持つ。空の側は限りがない。 */
export type Range = { readonly min: string; readonly max: string };

/** 1 枚が複数持ちうる値の並び。all が false なら選んだ値のどれかを持つ（OR）、true ならすべてを持つ（AND）カードに当たる。 */
export type Choice<T> = { readonly values: readonly T[]; readonly all: boolean };

/** カードを絞る条件。付けない条件は省くか、空の値にする。素の配列の値の並びは、選んだどれかを持つカードに当たる。 */
export type CardFilter = {
  /** どちらかの面の名前に似ているカードを、似ている順に並べる。 */
  readonly name?: string;
  readonly text?: string;
  readonly element?: Choice<Element>;
  readonly class?: Choice<CardClass>;
  readonly type?: Choice<CardType>;
  readonly subtype?: Choice<string>;
  readonly costType?: CostType;
  readonly cost?: Range;
  /** コストが X のカードに絞る。cost の範囲より優先する。 */
  readonly costX?: boolean;
  readonly level?: Range;
  readonly life?: Range;
  readonly power?: Range;
  readonly durability?: Range;
  readonly speed?: CardSpeed;
  /** セットの略号。 */
  readonly set?: readonly string[];
  readonly rarity?: readonly number[];
  readonly illustrator?: string;
};

/** 範囲の欄に打てる数の桁。backend は 4 桁より長い数を 400 にする。 */
export const RANGE_DIGITS = 4;

/** 文字列の欄に打てる長さ。backend はこれより長いと 400 にする。 */
export const PHRASE_LENGTH = 100;

type CardListQuery = InferRequestType<typeof backend.cards.$get>["query"];

/** 条件だけの、カードの一覧の問い合わせ。 */
export type CardFilterQuery = Omit<CardListQuery, "limit" | "offset" | "sort">;

/**
 * カードの一覧の並べ方。似ている順に並べる問い合わせ（isSortedByMatch）では使われない。
 * コストの順は、コストの種類ごとにまとめた中を値の順に並べる。
 */
export type CardSort = NonNullable<CardListQuery["sort"]>;

/** 選べる並べ方。画面に出す順に並べる。 */
export const CARD_SORTS = keysOf({
  nameAsc: true,
  nameDesc: true,
  costAsc: true,
  costDesc: true,
} satisfies Record<CardSort, true>);

/** backend が、並べ方によらず似ている順に並べる問い合わせか。 */
export const isSortedByMatch = ({ name }: CardFilterQuery): boolean => name !== undefined;

/** 条件を一覧の問い合わせにする。空の条件は載せない。 */
export function toFilterQuery(filter: CardFilter): CardFilterQuery {
  const entries: [keyof CardFilterQuery, string | string[] | undefined][] = [
    ["name", phrase(filter.name)],
    ["text", phrase(filter.text)],
    ["element", choice(filter.element)],
    ["class", choice(filter.class)],
    ["type", choice(filter.type)],
    ["subtype", choice(filter.subtype)],
    ["costType", filter.costType],
    ["cost", filter.costX ? "X" : range(filter.cost)],
    ["level", range(filter.level)],
    ["life", range(filter.life)],
    ["power", range(filter.power)],
    ["durability", range(filter.durability)],
    ["speed", filter.speed],
    ["set", anyOf(filter.set)],
    ["rarity", anyOf(filter.rarity?.map(String))],
    ["illustrator", phrase(filter.illustrator)],
  ];
  return Object.fromEntries(entries.filter(([, v]) => v !== undefined));
}

/** 付けている条件の数。値の並びと範囲は、1 つの欄を 1 つと数える。 */
export function countFilters(filter: CardFilter): number {
  return Object.keys(toFilterQuery(filter)).length;
}

const phrase = (v: string | undefined) => (v?.trim() ? v.trim() : undefined);

const anyOf = (values: readonly string[] | undefined) =>
  values?.length ? values.join(",") : undefined;

// AND は、値ごとにキーを繰り返す（type=ALLY&type=UNIQUE）
const choice = (c: Choice<string> | undefined) =>
  !c?.values.length ? undefined : c.all ? [...c.values] : c.values.join(",");

function range(r: Range | undefined): string | undefined {
  const min = r?.min.trim() ?? "";
  const max = r?.max.trim() ?? "";
  if (min === "" && max === "") return undefined;
  return min === max ? min : `${min}..${max}`;
}
