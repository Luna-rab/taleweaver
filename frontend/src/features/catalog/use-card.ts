import { useSuspenseQuery } from "@tanstack/react-query";

import type { CardId } from "@/domain/value-objects/card-id";
import {
  fetchCard,
  fetchCards,
  type Card,
  type CardPage,
  type Page,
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

/**
 * カードを 1 ページ読む。読み込み中は描画を止めるので、呼ぶ側が Suspense で囲む。
 * 読んだカードは 1 枚ずつ useCard のキャッシュにも入れ、表示するときに読み直さない。
 */
export function useCards(page: Page): CardPage {
  return useSuspenseQuery({
    queryKey: ["catalog", "cards", page],
    queryFn: async ({ client }) => {
      const cards = await fetchCards(page);
      cards.items.forEach((card) => client.setQueryData(cardKey(card.id), card));
      return cards;
    },
    staleTime: CARD_STALE_TIME,
  }).data;
}
