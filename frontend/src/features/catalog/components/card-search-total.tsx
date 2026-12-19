import type { ComponentProps } from "react";

import { useCardSearchResult } from "@/features/catalog/use-card-search";

/** 名前と条件に合うカードの数（例: 124 枚）。合うカードがなければ何も出さない。読み込み中は止まる。 */
export function CardSearchTotal(props: ComponentProps<"span">) {
  const { total } = useCardSearchResult();
  if (total === 0) return null;
  return <span {...props}>{total.toLocaleString()} 枚</span>;
}
