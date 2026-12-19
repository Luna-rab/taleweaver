import { createContext, use, useDeferredValue, useState } from "react";

import type { CardId } from "@/domain/value-objects/card-id";
import { nextOffset, useCards } from "@/features/catalog/use-card";
import {
  type CardFilter,
  type CardFilterQuery,
  toFilterQuery,
} from "@/infrastructure/http/card-filter";
import type { Card, CardQuery } from "@/infrastructure/http/catalog";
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
  /** 今出している結果の問い合わせ。条件やページを変えても、次を読み終えるまで前の問い合わせのまま。 */
  readonly query: CardQuery;
  /** 条件やページを変えて、次の結果を読んでいる間 true。その間も前の結果を出している。 */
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
 * CardSearch が持つ状態を作る。条件がなければ、全部のカードを名前の順に読む。
 * 条件が変わったら 1 ページ目に戻す。条件やページを変えると、次の結果を読み終えるまで前の結果を出し続ける。
 */
export function useCardSearchState({
  limit,
  mode,
  onSelect,
}: {
  limit: number;
  mode: CardSearchMode;
  onSelect: (id: CardId) => void;
}): [CardSearchFilterState, CardSearchState] {
  const [filter, setFilter] = useState<CardFilter>({});
  const filterKey = useFilterKey(filter);
  // ページはそのときの条件と組にして持ち、条件が変わったら 1 ページ目とみなす
  const [paging, setPaging] = useState({ filterKey, offset: 0 });
  const offset = paging.filterKey === filterKey ? paging.offset : 0;
  // 遅らせた値で読むと、React は新しい結果を裏で読み、読み終えるまで前の結果を出し続ける。
  // useDeferredValue は Object.is で比べるので、問い合わせのオブジェクトではなく文字列と数を遅らせる
  const shownFilterKey = useDeferredValue(filterKey);
  const shownOffset = useDeferredValue(offset);

  return [
    {
      filter,
      change: (fields) => setFilter((current) => ({ ...current, ...fields })),
      clear: () => setFilter({}),
    },
    {
      mode,
      query: {
        limit,
        offset: shownOffset,
        // 条件がなければ載せず、条件のない問い合わせを 1 つのキャッシュにまとめる
        ...(shownFilterKey === NO_FILTER ? {} : { filter: parseFilterKey(shownFilterKey) }),
      },
      loading: shownFilterKey !== filterKey || shownOffset !== offset,
      offset,
      prev: () => setPaging({ filterKey, offset: offset - limit }),
      next: () => setPaging({ filterKey, offset: offset + limit }),
      select: onSelect,
    },
  ];
}

const NO_FILTER = JSON.stringify({});

/**
 * 条件を、比べられる文字列（問い合わせの JSON）にする。打つ欄は打ち終えるまで待ち、選ぶ欄はすぐ変える。
 * 打つ欄も、空にしたら待たずに外す。待つと、すべて解除やチップの × で選ぶ欄だけが先に外れ、
 * 打つ欄だけで絞った結果を一度読むため。外すときは待っていた値も捨てる。残すと、空にしてすぐ打ち直したときに、
 * 消した値で一度探す。
 * 問い合わせの欄の並びは toFilterQuery が決めるので、同じ条件は同じ文字列になる。
 */
function useFilterKey(filter: CardFilter): string {
  const { name, text, illustrator, cost, level, life, power, durability, ...chosen } = filter;
  const typedNow = { name, text, illustrator, cost, level, life, power, durability };
  // 打つ欄は JSON にしてから待つ。オブジェクトのまま待つと、描くたびに別の値とみなして待ち直し続ける
  const typed = JSON.parse(
    useDebouncedValue(JSON.stringify(typedNow), TYPING_PAUSE_MS, dropsField),
  ) as typeof typedNow;
  return JSON.stringify(toFilterQuery({ ...chosen, ...typed }));
}

/** 打つ欄の JSON が prev から next に変わるあいだに、問い合わせから外れる欄があるか。 */
function dropsField(prev: string, next: string): boolean {
  const kept = toFilterQuery(JSON.parse(next) as CardFilter);
  return Object.keys(toFilterQuery(JSON.parse(prev) as CardFilter)).some((key) => !(key in kept));
}

// 自分で作った JSON を読み戻すだけなので、形は確かめない
const parseFilterKey = (key: string) => JSON.parse(key) as CardFilterQuery;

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
