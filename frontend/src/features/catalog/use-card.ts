import {
  type Query,
  type QueryClient,
  useQueryClient,
  useSuspenseInfiniteQuery,
  useSuspenseQueries,
  useSuspenseQuery,
} from "@tanstack/react-query";

import type { CardId } from "@/domain/value-objects/card-id";
import {
  fetchCard,
  fetchCards,
  type Card,
  type CardPage,
  type CardQuery,
} from "@/infrastructure/http/catalog";

/**
 * カードとその選択肢（セット・subtype など）が変わるのは取得元との同期のときだけなので、読んでから 5 分は読み直さない。
 * 既定の 0 のままだと、一覧で入れたキャッシュがすぐ古いとみなされ、表示するたびに 1 枚ずつ読み直す。
 */
export const CARD_STALE_TIME = 5 * 60 * 1000;

/** useCard のキャッシュのキー。useCards が読んだカードを入れるときにも使う。 */
const CARD_KEY_PREFIX = ["catalog", "card"];
const cardKey = (id: CardId) => [...CARD_KEY_PREFIX, id];

/** カード 1 枚の読み方。useCard と useCardsById が同じキャッシュを同じ設定で読むよう、1 か所で決める。 */
const cardQuery = (id: CardId) => ({
  queryKey: cardKey(id),
  queryFn: () => fetchCard(id),
  staleTime: CARD_STALE_TIME,
});

/** カードを 1 枚読む。ないときは null。読み込み中は描画を止めるので、呼ぶ側が Suspense で囲む。 */
export function useCard(id: CardId): Card | null {
  return useSuspenseQuery(cardQuery(id)).data;
}

/**
 * カードをまとめて読み、id から引けるようにして返す。ないカードは入れない。
 * 読み込み中は描画を止めるので、呼ぶ側が Suspense で囲む。キャッシュは useCard と同じ。
 */
export function useCardsById(ids: readonly CardId[]): ReadonlyMap<CardId, Card> {
  return useSuspenseQueries({
    queries: [...new Set(ids)].map(cardQuery),
    combine: byId,
  });
}

// combine を描くたびに作り直さないよう外に置く。同じ関数なら、読んだ結果が変わったときだけ呼ばれる
const byId = (results: readonly { readonly data: Card | null }[]) =>
  new Map(results.flatMap(({ data }) => (data === null ? [] : [[data.id, data]])));

/**
 * useCardsById と同じキャッシュから、描画の外でカードを引く。ないカードは入れない。
 * まだ読み終えていないカード（ないと分かったカードは読み終えたとみなす）が 1 枚でもあれば null を返す。
 */
export function cachedCardsById(
  client: QueryClient,
  ids: readonly CardId[],
): ReadonlyMap<CardId, Card> | null {
  // undefined は読み終えていない、null は読んだがなかった
  const cached = [...new Set(ids)].map((id) => client.getQueryData<Card | null>(cardKey(id)));
  return cached.includes(undefined)
    ? null
    : new Map(cached.flatMap((card) => (card ? [[card.id, card]] : [])));
}

/**
 * カードを読めずにエラーを投げた後、試し直す前に呼ぶ関数を返す。呼ばずに描き直すと、
 * useCard と useCardsById は読み直さず、覚えた失敗をまた投げる。
 * TanStack Query の useQueryErrorResetBoundary は使わない。描き直した最初の描画で忘れさせた印を消すので、
 * キャンバスのように、つないだ後の描画でカードを読み始めるものでは、覚えた失敗をまた投げる。
 */
export function useRetryCards(): () => void {
  const client = useQueryClient();
  return () => client.removeQueries({ queryKey: CARD_KEY_PREFIX, predicate: isUnread });
}

/**
 * カードの検索か、条件の選択肢を読めずにエラーを投げた後、試し直す前に呼ぶ関数を返す。
 * 呼ばずに描き直すと、覚えた失敗をまた投げる。
 */
export function useRetryCatalog(): () => void {
  const client = useQueryClient();
  return () => client.removeQueries({ queryKey: ["catalog"], predicate: isUnread });
}

/**
 * 1 度も読めずに失敗したか。読んだ後の読み直しに失敗したものは、前のデータを残したまま status が error になる。
 * それまで捨てると、そのデータを見せているキャンバスなどが、読み込み中の表示に戻ってしまう。
 */
const isUnread = ({ state }: Query) => state.status === "error" && state.data === undefined;

/** カードを読み、useCardsById と同じキャッシュに入れる。読み終えたカードは読み直さない。 */
export async function loadCards(client: QueryClient, ids: readonly CardId[]): Promise<void> {
  await Promise.all([...new Set(ids)].map((id) => client.ensureQueryData(cardQuery(id))));
}

/**
 * loadCards と同じく読み、id から引けるようにして返す。ないカードは入れない。
 * 読めなかったことを画面に出さない飾りのために使う。失敗をキャッシュに残すと、後で同じカードを読む
 * useCard と useCardsById が、読み直さずにその失敗を投げるので、捨ててから投げる。
 */
export async function loadCardsForDecoration(
  client: QueryClient,
  ids: readonly CardId[],
): Promise<ReadonlyMap<CardId, Card>> {
  const cards = await Promise.all(
    [...new Set(ids)].map(async (id) => {
      try {
        return { data: await client.ensureQueryData(cardQuery(id)) };
      } catch (error) {
        // 1 枚ずつ捨てる。Promise.all は最初の失敗で終わるので、まとめて捨てると、後から失敗したカードが残る
        client.removeQueries({ queryKey: cardKey(id), predicate: isUnread });
        throw error;
      }
    }),
  );
  return byId(cards);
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
