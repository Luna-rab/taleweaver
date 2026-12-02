import { useSuspenseInfiniteQuery, useSuspenseQuery } from "@tanstack/react-query";

import type { CardId } from "@/domain/value-objects/card-id";
import {
  fetchCard,
  fetchCards,
  type Card,
  type CardPage,
  type CardQuery,
} from "@/infrastructure/http/catalog";

/**
 * カードが変わるのは取得元との同期のときだけなので、読んでから 5 分は読み直さない。
 * 既定の 0 のままだと、一覧で入れたキャッシュがすぐ古いとみなされ、表示するたびに 1 枚ずつ読み直す。
 */
const CARD_STALE_TIME = 5 * 60 * 1000;

/** useCard のキャッシュのキー。useCards が読んだカードを入れるときにも使う。 */
const cardKey = (id: CardId) => ["catalog", "card", id];

/** カードを 1 枚読む。ないときは null。読み込み中は描画を止めるので、呼ぶ側が Suspense で囲む。 */
export function useCard(id: CardId): Card | null {
  return useSuspenseQuery({
    queryKey: cardKey(id),
    queryFn: () => fetchCard(id),
    staleTime: CARD_STALE_TIME,
  }).data;
}

/** page の続きのページの先頭の位置。続きがなければ undefined。 */
export function nextOffset(page: CardPage): number | undefined {
  const next = page.offset + page.items.length;
  // 空のページの後ろを読みにいくと、同じ offset を読み続ける
  return page.items.length > 0 && next < page.total ? next : undefined;
}

/** useCards が返すもの。 */
export type CardPages = {
  /** 読み終えたページ。query.offset のページから順に並び、1 つ以上ある。 */
  readonly pages: readonly [CardPage, ...CardPage[]];
  /** 続きのページを読み足す。読み足している間に呼んでも、もう 1 ページは読まない。描画は止めない。 */
  readonly loadMore: () => void;
  readonly loadingMore: boolean;
};

/**
 * query.offset から limit 枚ずつカードを読む。最初のページを読む間は描画を止めるので、呼ぶ側が Suspense で囲む。
 * name を渡すと、名前の似ているカードを似ている順に読む。
 * 読んだカードは 1 枚ずつ useCard のキャッシュにも入れ、表示するときに読み直さない。
 */
export function useCards(query: CardQuery): CardPages {
  const result = useSuspenseInfiniteQuery({
    queryKey: ["catalog", "cards", query],
    queryFn: async ({ client, pageParam }) => {
      const cards = await fetchCards({ ...query, offset: pageParam });
      cards.items.forEach((card) => client.setQueryData(cardKey(card.id), card));
      return cards;
    },
    initialPageParam: query.offset,
    getNextPageParam: nextOffset,
    // 読み足したページは、開いている間は古くなったとみなさない。古くなったとみなすと、読み足した全部のページを
    // 1 ページずつ順に読み直す。閉じて gcTime（既定 5 分）がたてば捨てられ、次に開いたときに読み直す
    staleTime: Infinity,
  });
  const { fetchNextPage } = result;
  const [first, ...rest] = result.data.pages;
  return {
    pages: [first!, ...rest],
    loadMore: () => void fetchNextPage({ cancelRefetch: false }),
    loadingMore: result.isFetchingNextPage,
  };
}
