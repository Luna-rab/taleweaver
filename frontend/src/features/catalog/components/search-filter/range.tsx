import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import {
  COST_X_NAME,
  FIELD_NAMES,
  rangeText,
} from "@/features/catalog/appearance/card-filter-names";
import { useCardSearchFilter } from "@/features/catalog/use-card-search";

/**
 * 目盛りの右端。今のカードに印刷されたいちばん大きい値に合わせる。右端は「以上」を表すので、
 * これより大きい値のカードが出ても探せなくなることはない。
 */
const RANGE_MAX = { cost: 16, level: 4, life: 32, power: 8, durability: 9 };

/** 数の範囲で絞る欄。 */
export type RangeField = keyof typeof RANGE_MAX;

/** SearchFilterRange が children に渡す、値と props。slider は、つまみが 2 つの Slider の根に広げる。 */
export type SearchFilterRangeProps = {
  label: string;
  /** 選んでいる範囲の短い文（例: 2〜4）。コストを X に絞っている間は X Cost。絞っていなければ null。 */
  text: string | null;
  slider: {
    min: number;
    max: number;
    /** 下限と上限のつまみの位置。 */
    value: readonly [number, number];
    disabled: boolean;
    onValueChange: (value: readonly [number, number]) => void;
  };
};

/**
 * 範囲（コスト・レベル・ライフ・パワー・耐久）を選ぶ Slider の props を children に渡す。
 * つまみが端にある側は限りなしとみなす。
 * コストを X に絞っている間は動かせない。つまみが止まるまで待ってから探し直す。止まらない。
 */
export function SearchFilterRange({
  field,
  children,
}: {
  field: RangeField;
  children: (props: SearchFilterRangeProps) => ReactNode;
}) {
  const { t } = useTranslation();
  const { filter, change } = useCardSearchFilter();
  const range = filter[field];
  const end = RANGE_MAX[field];
  const costX = field === "cost" && (filter.costX ?? false);
  return children({
    label: FIELD_NAMES[field],
    text: costX ? COST_X_NAME : range === undefined ? null : rangeText(range, t),
    slider: {
      min: 0,
      max: end,
      value: [range?.min ?? 0, range?.max ?? end],
      disabled: costX,
      onValueChange: ([low, high]) => {
        const min = low === 0 ? null : low;
        const max = high === end ? null : high;
        change({ [field]: min === null && max === null ? undefined : { min, max } });
      },
    },
  });
}

/** SearchFilterCostX が children に渡す、Toggle の props。 */
export type SearchFilterCostXProps = {
  pressed: boolean;
  onPressedChange: (pressed: boolean) => void;
};

/**
 * コストを X に絞る Toggle の props を children に渡す。onPressedChange は素の要素が受けないので、render では差し替えない。
 * 絞っている間は、コストの範囲を使わない。止まらない。
 */
export function SearchFilterCostX({
  children,
}: {
  children: (props: SearchFilterCostXProps) => ReactNode;
}) {
  const { filter, change } = useCardSearchFilter();
  return children({
    pressed: filter.costX ?? false,
    onPressedChange: (costX) => change({ costX }),
  });
}
