import { useSuspenseQuery } from "@tanstack/react-query";

import { CARD_STALE_TIME } from "@/features/catalog/use-card";
import {
  type CardFilterOptions,
  type CardSet,
  fetchCardFilterOptions,
  fetchSets,
} from "@/infrastructure/http/catalog";

/** 条件の選択肢に並べる subtype・イラストレーター・レアリティ。読み込み中は描画を止めるので、呼ぶ側が Suspense で囲む。 */
export function useCardFilterOptions(): CardFilterOptions {
  return useSuspenseQuery({
    queryKey: ["catalog", "filter-options"],
    queryFn: fetchCardFilterOptions,
    staleTime: CARD_STALE_TIME,
  }).data;
}

/** セットの選択肢。読み込み中は描画を止めるので、呼ぶ側が Suspense で囲む。 */
export function useCardSets(): readonly CardSet[] {
  return useSuspenseQuery({
    queryKey: ["catalog", "sets"],
    queryFn: fetchSets,
    staleTime: CARD_STALE_TIME,
  }).data;
}
