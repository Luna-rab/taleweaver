import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import type { TFunction } from "i18next";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import {
  costTypeName,
  rarityName,
  titleCase,
} from "@/features/catalog/appearance/card-filter-names";
import { useCardSearchFilter } from "@/features/catalog/use-card-search";
import {
  type CardFilter,
  type Choice,
  type Range,
  toFilterQuery,
} from "@/infrastructure/http/card-filter";

/** SearchFilterChips が children に 1 つずつ渡す、付けている条件。 */
export type SearchFilterChip = {
  /** 条件の欄の名前。key に使える。 */
  field: string;
  /** 欄の見出し（例: 属性）。 */
  label: string;
  /** 値の短い文（例: Fire OR Water）。AND と OR を切り替えられる欄はそのどちらかで、ほかは / で区切る。 */
  text: string;
  /** この条件を外す。 */
  remove: () => void;
};

/**
 * 付けている条件を、children に 1 つずつ渡して並べる。既定は div で、render で差し替えられる。
 * 条件がなければ何も出さない。止まらない。
 */
export function SearchFilterChips({
  render,
  ref,
  children,
  ...props
}: Omit<useRender.ComponentProps<"div">, "children"> & {
  children: (chip: SearchFilterChip) => ReactNode;
}) {
  const { t } = useTranslation();
  const { filter, change } = useCardSearchFilter();
  const chips = describeFilter(filter, t).map(({ field, text }) => ({
    field,
    label: t(`cardFilter.field.${field}`),
    text,
    remove: () => change({ [field]: undefined, ...(field === "cost" ? { costX: undefined } : {}) }),
  }));
  return useRender({
    render,
    ref,
    enabled: chips.length > 0,
    props: mergeProps<"div">({ children: chips.map((chip) => children(chip)) }, props),
  });
}

type Field = Exclude<keyof CardFilter, "costX">;

const describeChoice = <T extends string>(c: Choice<T> | undefined, name: (v: T) => string) =>
  c!.values.map(name).join(c!.all ? " AND " : " OR ");

const describeList = <T extends string | number>(
  values: readonly T[] | undefined,
  name: (v: T) => string,
) => values!.map(name).join(" / ");

function describeRange(r: Range | undefined, t: TFunction): string {
  const min = r!.min.trim();
  const max = r!.max.trim();
  if (min === max) return min;
  if (max === "") return t("cardFilter.atLeast", { min });
  if (min === "") return t("cardFilter.atMost", { max });
  return t("common.range", { from: min, to: max });
}

// 付いている条件だけを呼ぶので、値は空でない
const DESCRIBE: Record<Field, (filter: CardFilter, t: TFunction) => string> = {
  name: (f) => f.name!.trim(),
  text: (f) => f.text!.trim(),
  element: (f) => describeChoice(f.element, titleCase),
  class: (f) => describeChoice(f.class, titleCase),
  type: (f) => describeChoice(f.type, titleCase),
  subtype: (f) => describeChoice(f.subtype, titleCase),
  costType: (f, t) => describeList(f.costType, (v) => costTypeName(v, t)),
  cost: (f, t) => (f.costX ? "X" : describeRange(f.cost, t)),
  level: (f, t) => describeRange(f.level, t),
  life: (f, t) => describeRange(f.life, t),
  power: (f, t) => describeRange(f.power, t),
  durability: (f, t) => describeRange(f.durability, t),
  speed: (f) => describeList(f.speed, titleCase),
  set: (f) => describeList(f.set, String),
  rarity: (f) => describeList(f.rarity, rarityName),
  illustrator: (f) => f.illustrator!.trim(),
};

/**
 * 付けている条件を、欄と値の短い文にする。どの条件が付いているかは問い合わせと同じ toFilterQuery で決め、
 * チップと条件の数と問い合わせがずれないようにする。
 */
function describeFilter(filter: CardFilter, t: TFunction) {
  // toFilterQuery が載せる欄は、条件の欄（Field）だけ
  const fields = Object.keys(toFilterQuery(filter)) as Field[];
  return fields.map((field) => ({ field, text: DESCRIBE[field](filter, t) }));
}
