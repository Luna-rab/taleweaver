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
  type SearchFilterChoiceProps,
  SearchFilterMatch,
  type SearchFilterMatchProps,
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
} from "@/features/catalog/components/search-filter/range";
import { SearchFilterText } from "@/features/catalog/components/search-filter/text";

// search-filter/ の部品のテストが共有する画面。部品をすべて素の要素で組む。

/** 値の並びを、押すと選び直すボタンで組む。Combobox の代わりに、部品が渡す props の約束だけを使う。 */
function ChoiceButtons({
  label,
  items,
  value,
  onValueChange,
  itemToStringLabel,
}: SearchFilterChoiceProps) {
  return (
    <div role="group" aria-label={label}>
      {items.map((v) => (
        <button
          key={v}
          type="button"
          aria-pressed={value.includes(v)}
          onClick={() =>
            onValueChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v])
          }
        >
          {itemToStringLabel(v)}
        </button>
      ))}
    </div>
  );
}

/** AND と OR を、押すと切り替わるボタンで組む。ToggleGroup の代わりに、部品が渡す props の約束だけを使う。 */
function MatchButtons({ value, onValueChange, ...props }: SearchFilterMatchProps) {
  return (
    <div role="group" {...props}>
      {[
        ["all", "AND"],
        ["any", "OR"],
      ].map(([v, label]) => (
        <button
          key={v}
          type="button"
          aria-pressed={value.includes(v)}
          onClick={() => onValueChange(value.includes(v) ? [] : [v])}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function Check({ label, checked, onCheckedChange }: { label: string } & SearchFilterCostXProps) {
  return (
    <input
      type="checkbox"
      aria-label={label}
      checked={checked}
      onChange={(e) => onCheckedChange(e.target.checked)}
    />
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
        <SearchFilterRange field="cost" side="min" />
        <SearchFilterCostX>{(check) => <Check label="X" {...check} />}</SearchFilterCostX>
        <SearchFilterChoice field="element">{(c) => <ChoiceButtons {...c} />}</SearchFilterChoice>
        <SearchFilterChoice field="type">{(c) => <ChoiceButtons {...c} />}</SearchFilterChoice>
        <SearchFilterMatch field="type">{(m) => <MatchButtons {...m} />}</SearchFilterMatch>
        <SearchFilterChoice field="speed">{(c) => <ChoiceButtons {...c} />}</SearchFilterChoice>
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
