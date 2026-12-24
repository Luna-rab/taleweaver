import { createContext, use, useDeferredValue, useState } from "react";

import type { CardId } from "@/domain/value-objects/card-id";
import { nextOffset, useCards } from "@/features/catalog/use-card";
import {
  type CardFilter,
  type CardFilterQuery,
  type CardSort,
  isSortedByMatch,
  toFilterQuery,
} from "@/infrastructure/http/card-filter";
import type { Card, CardQuery, Page } from "@/infrastructure/http/catalog";
import { useDebouncedValue } from "@/lib/use-debounced-value";

/** 打ち終えてからこれだけ待って探す。1 文字ごとに問い合わせないため。 */
const TYPING_PAUSE_MS = 300;

/**
 * 結果の見せ方。pages は 1 ページずつ前後に送る。infinite は、一覧の終わりが見えたら続きを読み足して並べる。
 */
export type CardSearchMode = "pages" | "infinite";

/** カードを絞る条件。欄に打つたびに変わるので、ほかの状態と context を分け、結果を描く部品を描き直さない。 */
export type CardSearchFilterState = {
  readonly filter: CardFilter;
  /** この条件では、CardSearch に渡した並べ方によらず似ている順に並ぶか。打ち終えるのを待たずに変わる。 */
  readonly sortedByMatch: boolean;
  /** 渡した欄だけを置き換える。undefined を渡すと、その条件を外す。 */
  readonly change: (fields: Partial<CardFilter>) => void;
  /** 条件をすべて外す。 */
  readonly clear: () => void;
};

/**
 * CardSearch が配る、検索の状態と操作。何を読むかだけを持ち、結果は持たない。
 * 結果は、それを使う部品が useCardSearchResult で読む。
 */
export type CardSearchState = {
  readonly mode: CardSearchMode;
  /** 今出している結果の問い合わせ。条件・並べ方・ページを変えても、次を読み終えるまで前の問い合わせのまま。 */
  readonly query: CardQuery;
  /** 条件・並べ方・ページを変えて、次の結果を読んでいる間 true。その間も前の結果を出している。 */
  readonly loading: boolean;
  /** 選んでいるページの先頭の位置（読み終える前の位置）。infinite では 0 のまま。 */
  readonly offset: number;
  readonly prev: () => void;
  readonly next: () => void;
  /** カードが選ばれたことを、CardSearch の onSelect に伝える。 */
  readonly select: (id: CardId) => void;
};

/** CardSearch（components/card-search.tsx）が値を入れる。 */
export const CardSearchFilterContext = createContext<CardSearchFilterState | null>(null);
export const CardSearchContext = createContext<CardSearchState | null>(null);

/**
 * CardSearch が持つ状態を作る。条件がなければ、全部のカードを読む。
 * 条件か並べ方が変わったら 1 ページ目に戻す。条件・並べ方・ページを変えると、次の結果を読み終えるまで前の結果を出し続ける。
 */
export function useCardSearchState({
  limit,
  mode,
  sort,
  onSelect,
}: {
  limit: number;
  mode: CardSearchMode;
  sort: CardSort | undefined;
  onSelect: (id: CardId) => void;
}): [CardSearchFilterState, CardSearchState] {
  const [filter, setFilter] = useState<CardFilter>({});
  const listKey = toListKey(useFilterQuery(filter), sort);
  // ページはそのときの条件と並べ方と組にして持ち、どちらかが変わったら 1 ページ目とみなす
  const [paging, setPaging] = useState({ listKey, offset: 0 });
  const offset = paging.listKey === listKey ? paging.offset : 0;
  // 遅らせた値で読むと、React は新しい結果を裏で読み、読み終えるまで前の結果を出し続ける。
  // useDeferredValue は Object.is で比べるので、問い合わせのオブジェクトではなく文字列と数を遅らせる
  const shownListKey = useDeferredValue(listKey);
  const shownOffset = useDeferredValue(offset);

  return [
    {
      filter,
      sortedByMatch: isSortedByMatch(toFilterQuery(filter)),
      change: (fields) => setFilter((current) => ({ ...current, ...fields })),
      clear: () => setFilter({}),
    },
    {
      mode,
      query: { limit, offset: shownOffset, ...parseListKey(shownListKey) },
      loading: shownListKey !== listKey || shownOffset !== offset,
      offset,
      prev: () => setPaging({ listKey, offset: offset - limit }),
      next: () => setPaging({ listKey, offset: offset + limit }),
      select: onSelect,
    },
  ];
}

/**
 * 問い合わせのうちページのほかを、比べられる文字列（JSON）にする。
 * 使われない並べ方は載せず、並べ方だけが違う同じ結果を 1 つのキャッシュにまとめる。
 * 条件の欄の並びは toFilterQuery が決めるので、同じ条件は同じ文字列になる。
 */
function toListKey(filter: CardFilterQuery, sort: CardSort | undefined): string {
  const list: Omit<CardQuery, keyof Page> = {
    filter,
    sort: isSortedByMatch(filter) ? undefined : sort,
  };
  return JSON.stringify(list);
}

// 自分で作った JSON を読み戻すだけなので、形は確かめない
const parseListKey = (key: string) => JSON.parse(key) as Omit<CardQuery, keyof Page>;

/**
 * 条件を問い合わせにする。打つ欄は打ち終えるまで待ち、選ぶ欄はすぐ変える。
 * 打つ欄も、空にしたら待たずに外す。待つと、すべて解除やチップの × で選ぶ欄だけが先に外れ、
 * 打つ欄だけで絞った結果を一度読むため。外すときは待っていた値も捨てる。残すと、空にしてすぐ打ち直したときに、
 * 消した値で一度探す。
 */
function useFilterQuery(filter: CardFilter): CardFilterQuery {
  const { name, text, illustrator, cost, level, life, power, durability, ...chosen } = filter;
  const typedNow = { name, text, illustrator, cost, level, life, power, durability };
  // 打つ欄は JSON にしてから待つ。オブジェクトのまま待つと、描くたびに別の値とみなして待ち直し続ける
  const typed = JSON.parse(
    useDebouncedValue(JSON.stringify(typedNow), TYPING_PAUSE_MS, dropsField),
  ) as typeof typedNow;
  return toFilterQuery({ ...chosen, ...typed });
}

/** 打つ欄の JSON が prev から next に変わるあいだに、問い合わせから外れる欄があるか。 */
function dropsField(prev: string, next: string): boolean {
  const kept = toFilterQuery(JSON.parse(next) as CardFilter);
  return Object.keys(toFilterQuery(JSON.parse(prev) as CardFilter)).some((key) => !(key in kept));
}

/**
 * カードを絞る条件と、それを変える操作。CardSearch の下で呼ぶ。
 * components/search-filter/ の部品で足りないときに、自分で欄を作るために使う。
 */
export function useCardSearchFilter(): CardSearchFilterState {
  const filter = use(CardSearchFilterContext);
  if (filter === null) throw new Error("useCardSearchFilter は CardSearch の下で呼ぶ");
  return filter;
}

/**
 * CardSearch が持つ検索の状態と操作。CardSearch の下で呼ぶ。
 * components/card-search*.tsx の部品で足りないときに、自分で部品を作るために使う。
 */
export function useCardSearch(): CardSearchState {
  const search = use(CardSearchContext);
  if (search === null) throw new Error("useCardSearch は CardSearch の下で呼ぶ");
  return search;
}

/**
 * mode でしか使えない部品 part の中で、useCardSearch の代わりに呼ぶ。mode に合わない部品が置かれたら投げる。
 * 置いても何もしない部品になり、置き間違いに気づけないため。
 */
export function useCardSearchIn(mode: CardSearchMode, part: string): CardSearchState {
  const search = useCardSearch();
  if (search.mode !== mode) throw new Error(`${part} は CardSearch の mode="${mode}" で使う`);
  return search;
}

export type CardSearchResult = {
  /** 並べるカード。pages では今のページの分、infinite では読み足した分も含めた全部。 */
  readonly items: readonly Card[];
  /** 名前と条件に合うカードの数。 */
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
