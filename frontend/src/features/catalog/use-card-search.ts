import { createContext, use, useDeferredValue, useState } from "react";

import type { CardId } from "@/domain/value-objects/card-id";
import { nextOffset, useCards } from "@/features/catalog/use-card";
import type { Card, CardQuery } from "@/infrastructure/http/catalog";
import { useDebouncedValue } from "@/lib/use-debounced-value";

/** 打ち終えてからこれだけ待って探す。1 文字ごとに問い合わせないため。 */
const TYPING_PAUSE_MS = 300;

/**
 * 結果の見せ方。pages は 1 ページずつ前後に送る。infinite は、一覧の終わりが見えたら続きを読み足して並べる。
 */
export type CardSearchMode = "pages" | "infinite";

/** 検索欄の値。打つたびに変わるので、ほかの状態と context を分け、結果を描く部品を描き直さない。 */
export type CardSearchInputState = {
  readonly input: string;
  readonly setInput: (input: string) => void;
};

/**
 * CardSearch が配る、検索の状態と操作。何を読むかだけを持ち、結果は持たない。
 * 結果は、それを使う部品が useCardSearchResult で読む。
 */
export type CardSearchState = {
  readonly mode: CardSearchMode;
  /** 今出している結果の問い合わせ。名前やページを変えても、次を読み終えるまで前の問い合わせのまま。 */
  readonly query: CardQuery;
  /** 名前やページを変えて、次の結果を読んでいる間 true。その間も前の結果を出している。 */
  readonly loading: boolean;
  /** 選んでいるページの先頭の位置（読み終える前の位置）。infinite では 0 のまま。 */
  readonly offset: number;
  readonly prev: () => void;
  readonly next: () => void;
  /** カードが選ばれたことを、CardSearch の onSelect に伝える。 */
  readonly select: (id: CardId) => void;
};

/** CardSearch（components/card-search.tsx）が値を入れる。 */
export const CardSearchInputContext = createContext<CardSearchInputState | null>(null);
export const CardSearchContext = createContext<CardSearchState | null>(null);

/**
 * CardSearch が持つ状態を作る。名前が空なら、全部のカードを名前の順に読む。名前が変わったら 1 ページ目に戻す。
 * 名前やページを変えると、次の結果を読み終えるまで前の結果を出し続ける。
 */
export function useCardSearchState({
  limit,
  mode,
  onSelect,
}: {
  limit: number;
  mode: CardSearchMode;
  onSelect: (id: CardId) => void;
}): [CardSearchInputState, CardSearchState] {
  const [input, setInput] = useState("");
  const name = useDebouncedValue(input.trim(), TYPING_PAUSE_MS);
  // ページはそのときの名前と組にして持ち、名前が変わったら 1 ページ目とみなす
  const [paging, setPaging] = useState({ name, offset: 0 });
  const offset = paging.name === name ? paging.offset : 0;
  // 遅らせた値で読むと、React は新しい結果を裏で読み、読み終えるまで前の結果を出し続ける。
  // useDeferredValue は Object.is で比べるので、問い合わせのオブジェクトではなく文字列と数を遅らせる
  const shownName = useDeferredValue(name);
  const shownOffset = useDeferredValue(offset);

  return [
    { input, setInput },
    {
      mode,
      query: { limit, offset: shownOffset, ...(shownName === "" ? {} : { name: shownName }) },
      loading: shownName !== name || shownOffset !== offset,
      offset,
      prev: () => setPaging({ name, offset: offset - limit }),
      next: () => setPaging({ name, offset: offset + limit }),
      select: onSelect,
    },
  ];
}

/** 検索欄の値。CardSearch の下で呼ぶ。 */
export function useCardSearchInput(): CardSearchInputState {
  const input = use(CardSearchInputContext);
  if (input === null) throw new Error("useCardSearchInput は CardSearch の下で呼ぶ");
  return input;
}

/**
 * CardSearch が持つ検索の状態と操作。CardSearch の下で呼ぶ。
 * components/card-search.tsx の部品で足りないときに、自分で部品を作るために使う。
 */
export function useCardSearch(): CardSearchState {
  const search = use(CardSearchContext);
  if (search === null) throw new Error("useCardSearch は CardSearch の下で呼ぶ");
  return search;
}

export type CardSearchResult = {
  /** 並べるカード。pages では今のページの分、infinite では読み足した分も含めた全部。 */
  readonly items: readonly Card[];
  /** 名前に合うカードの数。 */
  readonly total: number;
  /** 並べているカードの後ろに、まだカードがあるか。 */
  readonly hasMore: boolean;
  /** infinite で、続きのページを読み足す。描画は止めない。 */
  readonly loadMore: () => void;
  readonly loadingMore: boolean;
};

/** 今出している結果を読む。CardSearch の下で呼ぶ。読み込み中は描画を止めるので、呼ぶ側が Suspense で囲む。 */
export function useCardSearchResult(): CardSearchResult {
  const { mode, query } = useCardSearch();
  const { pages, ...more } = useCards(query);
  // pages では最初のページだけを使う。同じ問い合わせを infinite で読み足していても、キャッシュを分けずに済む
  const shown = mode === "infinite" ? pages : [pages[0]];
  return {
    items: shown.flatMap((page) => page.items),
    total: pages[0].total,
    hasMore: nextOffset(shown.at(-1)!) !== undefined,
    ...more,
  };
}
