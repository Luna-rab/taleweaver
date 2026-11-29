import ky from "ky";

import { pageSchema } from "./schemas.js";

// 取得元は page_size を省くと 30 件ずつ返し、50 より大きい値は 50 に切り詰める。
const PAGE_SIZE = 50;

export type FetchedCards = {
  /** 取得元が返したカード。形はまだ確かめていない。 */
  readonly cards: readonly unknown[];
  /** 取得元が返した総数。 */
  readonly totalCards: number;
};

/**
 * カード検索の全ページを 1 ページずつ順に取得する。ネットワークの失敗・時間切れ・5xx などは ky が 2 回まで
 * 取り直し、それでも失敗すれば例外を投げる。ページの形が合わないときは、取り直しても同じ応答が返るので取り直さない。
 */
export async function fetchAllCards(baseUrl: string): Promise<FetchedCards> {
  const api = ky.create({ prefix: baseUrl, retry: { limit: 2, retryOnTimeout: true } });
  const fetchFrom = async (page: number): Promise<FetchedCards> => {
    const current = await api
      .get("cards/search", { searchParams: { page, page_size: PAGE_SIZE } })
      .json(pageSchema);
    if (!current.has_more) return { cards: current.data, totalCards: current.total_cards };
    const rest = await fetchFrom(page + 1);
    return { cards: [...current.data, ...rest.cards], totalCards: rest.totalCards };
  };
  return await fetchFrom(1);
}
