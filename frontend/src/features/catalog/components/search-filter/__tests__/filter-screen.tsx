import { QueryClientProvider } from "@tanstack/react-query";
import { Suspense, useState } from "react";
import { vi } from "vitest";

import { createQueryClient } from "@/app/query-client";
import { CardSearch } from "@/features/catalog/components/card-search";
import { CardSearchList } from "@/features/catalog/components/card-search-list";
import { CardSearchNext, CardSearchRange } from "@/features/catalog/components/card-search-pages";
import { SearchFilterChips } from "@/features/catalog/components/search-filter/chips";
import {
  SearchFilterChoice,
  SearchFilterMatch,
  type SearchFilterMatchProps,
  SearchFilterPick,
  type SearchFilterPickProps,
} from "@/features/catalog/components/search-filter/choice";
import {
  SearchFilterClear,
  SearchFilterCount,
} from "@/features/catalog/components/search-filter/clear";
import { SearchFilterIllustrator } from "@/features/catalog/components/search-filter/illustrator";
import { SearchFilterName } from "@/features/catalog/components/search-filter/name";
import {
  SearchFilterCostX,
  type SearchFilterCostXProps,
  SearchFilterRange,
  type SearchFilterRangeProps,
} from "@/features/catalog/components/search-filter/range";
import { SearchFilterText } from "@/features/catalog/components/search-filter/text";

// search-filter/ の部品のテストが共有する画面。部品をすべて素の要素で組む。

/**
 * 値の並びを、押すと選び直すボタンで組む。Combobox と ToggleGroup の代わりに、部品が渡す props の約束だけを使う。
 * single なら 1 つだけ選ぶ。
 */
function ChoiceButtons({
  label,
  items,
  value,
  onValueChange,
  itemToStringLabel,
  single = false,
}: SearchFilterPickProps & { single?: boolean }) {
  return (
    <div role="group" aria-label={label}>
      {items.map((v) => (
        <button
          key={v}
          type="button"
          aria-pressed={value.includes(v)}
          onClick={() =>
            onValueChange(
              value.includes(v) ? value.filter((x) => x !== v) : [...(single ? [] : value), v],
            )
          }
        >
          {itemToStringLabel(v)}
        </button>
      ))}
    </div>
  );
}

/** 今の方（AND か OR）を出し、押すと入れ替わるボタン。 */
function MatchButton({ all, toggle }: SearchFilterMatchProps) {
  return (
    <button type="button" onClick={toggle}>
      {all ? "AND" : "OR"}
    </button>
  );
}

function CostXButton({ pressed, onPressedChange }: SearchFilterCostXProps) {
  return (
    <button type="button" aria-pressed={pressed} onClick={() => onPressedChange(!pressed)}>
      X
    </button>
  );
}

/** 下限と上限を、素の range の input で組む。 */
function RangeInputs({ label, text, slider }: SearchFilterRangeProps) {
  const { min, max, value, disabled, onValueChange } = slider;
  const [low, high] = value;
  return (
    <div role="group" aria-label={label}>
      <input
        type="range"
        aria-label={`${label} の下限`}
        {...{ min, max, disabled }}
        value={low}
        onChange={(e) => onValueChange([Number(e.target.value), high])}
      />
      <input
        type="range"
        aria-label={`${label} の上限`}
        {...{ min, max, disabled }}
        value={high}
        onChange={(e) => onValueChange([low, Number(e.target.value)])}
      />
      <output>{text ?? "指定なし"}</output>
    </div>
  );
}

/** 条件の欄すべて・チップ・すべて解除と、結果の一覧とページ送りを描く。 */
export function FilterScreen() {
  const [client] = useState(createQueryClient);
  return (
    <QueryClientProvider client={client}>
      <CardSearch limit={10} onSelect={vi.fn()}>
        <SearchFilterName />
        <SearchFilterText />
        <SearchFilterRange field="cost">{(r) => <RangeInputs {...r} />}</SearchFilterRange>
        <SearchFilterCostX>{(x) => <CostXButton {...x} />}</SearchFilterCostX>
        <SearchFilterChoice field="element">{(c) => <ChoiceButtons {...c} />}</SearchFilterChoice>
        <SearchFilterChoice field="type">{(c) => <ChoiceButtons {...c} />}</SearchFilterChoice>
        <SearchFilterMatch field="type">{(m) => <MatchButton {...m} />}</SearchFilterMatch>
        <SearchFilterPick field="speed">{(p) => <ChoiceButtons {...p} single />}</SearchFilterPick>
        <SearchFilterCount aria-label="条件の数" />
        <Suspense fallback="条件を読み込み中">
          <SearchFilterChoice field="subtype">{(c) => <ChoiceButtons {...c} />}</SearchFilterChoice>
          <SearchFilterChoice field="set">{(c) => <ChoiceButtons {...c} />}</SearchFilterChoice>
          <SearchFilterChoice field="rarity">{(c) => <ChoiceButtons {...c} />}</SearchFilterChoice>
          <SearchFilterIllustrator>
            {({ items, value, onValueChange }) => (
              <input
                aria-label="イラストレーター"
                data-items={items.join(",")}
                value={value}
                onChange={(e) => onValueChange(e.target.value)}
              />
            )}
          </SearchFilterIllustrator>
        </Suspense>
        <SearchFilterChips>
          {(chip) => (
            <span key={chip.field}>
              {chip.label}: {chip.text}
              <button
                type="button"
                aria-label={`${chip.label}の条件を外す`}
                onClick={chip.remove}
              />
            </span>
          )}
        </SearchFilterChips>
        <SearchFilterClear>すべて解除</SearchFilterClear>
        <Suspense fallback="読み込み中">
          <CardSearchList>
            {(card) => <p key={card.id}>{card.front.characteristics.name}</p>}
          </CardSearchList>
          <CardSearchRange />
          <CardSearchNext />
        </Suspense>
      </CardSearch>
    </QueryClientProvider>
  );
}
