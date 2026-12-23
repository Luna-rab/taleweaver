import type { ReactNode } from "react";

import type { CardId } from "@/domain/value-objects/card-id";
import {
  CardSearchContext,
  CardSearchFilterContext,
  type CardSearchMode,
  useCardSearchState,
} from "@/features/catalog/use-card-search";
import type { CardSort } from "@/infrastructure/http/card-filter";

// カードを探して並べる部品の親。結果を描く部品は card-search-*.tsx に、絞り込みの欄は search-filter/ にある。
// 組み方は frontend/AGENTS.md の「組み合わせて使う部品」。どの部品も見た目を持たない。

/** 検索の状態を持ち、下の部品に配る。見た目は持たず、結果も読まないので止まらない。 */
export function CardSearch({
  limit,
  mode = "pages",
  sort,
  onSelect,
  children,
}: {
  /** 1 ページ（infinite では 1 回に読み足す分）の枚数。 */
  limit: number;
  mode?: CardSearchMode;
  /** 結果の並べ方。省けば backend の既定の順。名前で探している間は使わず、似ている順に並べる。 */
  sort?: CardSort;
  /** CardSearchItem が押されたときに呼ぶ。 */
  onSelect: (id: CardId) => void;
  children: ReactNode;
}) {
  const [filter, search] = useCardSearchState({ limit, mode, sort, onSelect });
  return (
    <CardSearchFilterContext value={filter}>
      <CardSearchContext value={search}>{children}</CardSearchContext>
    </CardSearchFilterContext>
  );
}
