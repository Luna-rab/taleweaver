import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { FIELD_NAMES } from "@/features/catalog/appearance/card-filter-names";
import { useCardSearchFilter } from "@/features/catalog/use-card-search";
import { RANGE_DIGITS, type Range } from "@/infrastructure/http/card-filter";

// 描くたびに作ると、ほかの欄に打つたびに値が変わったとみなされ、空の欄まで描き直す
const EMPTY_RANGE: Range = { min: "", max: "" };

/** 範囲を打つ欄（コスト・レベル・ライフ・パワー・耐久）。 */
export type SearchFilterRangeField = "cost" | "level" | "life" | "power" | "durability";

/**
 * 範囲（コスト・レベル・ライフ・パワー・耐久）の下限か上限を打つ欄。既定は input で、render で差し替えられる。
 * 数字だけを、backend が受ける桁まで打てる。コストを X に絞っている間は押せない。打ち終えるまで待ってから探し直す。止まらない。
 */
export function SearchFilterRange({
  field,
  side,
  render,
  ref,
  ...props
}: useRender.ComponentProps<"input"> & {
  field: SearchFilterRangeField;
  side: keyof Range;
}) {
  const { t } = useTranslation();
  const { filter, change } = useCardSearchFilter();
  const range = filter[field] ?? EMPTY_RANGE;
  return useRender({
    render,
    ref,
    defaultTagName: "input",
    props: mergeProps<"input">(
      {
        "aria-label": t(side === "min" ? "cardFilter.minOf" : "cardFilter.maxOf", {
          field: FIELD_NAMES[field],
        }),
        inputMode: "numeric",
        value: range[side],
        disabled: field === "cost" && (filter.costX ?? false),
        onChange: (e) =>
          change({
            // 日本語入力で打った全角の数字も残すため、半角に直してから数字以外を消す
            [field]: {
              ...range,
              [side]: e.target.value.normalize("NFKC").replace(/\D/g, "").slice(0, RANGE_DIGITS),
            },
          }),
      },
      props,
    ),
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
