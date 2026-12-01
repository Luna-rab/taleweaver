import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cn } from "cn";
import { type ComponentProps, type ReactNode, useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { CardId } from "@/domain/value-objects/card-id";
import {
  CardSearchContext,
  CardSearchInputContext,
  type CardSearchMode,
  useCardSearch,
  useCardSearchInput,
  useCardSearchResult,
  useCardSearchState,
} from "@/features/catalog/use-card-search";
import type { Card } from "@/infrastructure/http/catalog";

// 名前でカードを探す部品。組み方は frontend/AGENTS.md の「組み合わせて使う部品」。

/** 検索の状態を持ち、下の部品に配る。見た目は持たず、結果も読まないので止まらない。 */
export function CardSearch({
  limit,
  mode = "pages",
  onSelect,
  children,
}: {
  /** 1 ページ（infinite では 1 回に読み足す分）の枚数。 */
  limit: number;
  mode?: CardSearchMode;
  /** CardSearchItem が押されたときに呼ぶ。 */
  onSelect: (id: CardId) => void;
  children: ReactNode;
}) {
  const [input, search] = useCardSearchState({ limit, mode, onSelect });
  return (
    <CardSearchInputContext value={input}>
      <CardSearchContext value={search}>{children}</CardSearchContext>
    </CardSearchInputContext>
  );
}

/** mode に合わない部品が置かれたら投げる。置いても何もしない部品になり、置き間違いに気づけないため。 */
function useCardSearchIn(mode: CardSearchMode, part: string) {
  const search = useCardSearch();
  if (search.mode !== mode) throw new Error(`${part} は CardSearch の mode="${mode}" で使う`);
  return search;
}

/** 検索欄。打った値で探す。既定は shadcn の Input。render で input 互換の部品に差し替えられる。止まらない。 */
export function CardSearchInput({
  render = <Input />,
  ref,
  ...props
}: useRender.ComponentProps<"input">) {
  const { input, setInput } = useCardSearchInput();
  return useRender({
    render,
    ref,
    props: mergeProps<"input">({ value: input, onChange: (e) => setInput(e.target.value) }, props),
  });
}

/** 合うカードがなければ children を出す。読み込み中は止まる。 */
export function CardSearchEmpty({ children }: { children: ReactNode }) {
  return useCardSearchResult().total === 0 ? children : null;
}

/** 合うカードの数。読み込み中は止まる。 */
export function CardSearchCount({ className, ...props }: ComponentProps<"p">) {
  const { total } = useCardSearchResult();
  if (total === 0) return null;
  return (
    <p className={cn("text-sm text-muted-foreground", className)} {...props}>
      {total} 枚
    </p>
  );
}

/**
 * カードを children に 1 枚ずつ渡して並べる。既定は div で、render で差し替えられる。
 * pages では今のページの分、infinite では読み足した分も含めて並べる。
 * 読み込み中は止まる。名前やページを変えて次を読んでいる間は data-loading が付くので、
 * `data-loading:opacity-60` のように見た目を変えられる。読み足している間は付かない。
 */
export function CardSearchList({
  render,
  ref,
  children,
  ...props
}: Omit<useRender.ComponentProps<"div">, "children"> & {
  children: (card: Card) => ReactNode;
}) {
  const { loading } = useCardSearch();
  const { items, total } = useCardSearchResult();
  return useRender({
    render,
    ref,
    enabled: total > 0,
    // state は data-* になる。true なら data-loading が付き、false なら付かない
    state: { loading },
    props: mergeProps<"div">({ children: items.map((card) => children(card)) }, props),
  });
}

/**
 * 一覧の 1 枚。押すと CardSearch の onSelect にカードの id を渡す。key は使う側が付ける。止まらない。
 * 既定は button。render で差し替えても、押したときに onSelect を呼ぶ。
 */
export function CardSearchItem({
  card,
  render,
  ref,
  ...props
}: useRender.ComponentProps<"button"> & { card: Card }) {
  const { select } = useCardSearch();
  return useRender({
    render,
    ref,
    defaultTagName: "button",
    props: mergeProps<"button">(
      {
        // type は既定の button にだけ付ける。差し替えた要素（Autocomplete.Item の div など）には要らない
        ...(render === undefined ? { type: "button" as const } : {}),
        className: "text-left",
        onClick: () => select(card.id),
      },
      props,
    ),
  });
}

/**
 * mode="infinite" で一覧の後ろに置く目印。見えたら続きを読み足す。続きがなければ何も出さない。
 * children は目印の中に出す（例: 「読み込み中…」）。読み足している間は data-loading が付く。読み込み中は止まる。
 */
export function CardSearchMore(props: ComponentProps<"div">) {
  useCardSearchIn("infinite", "CardSearchMore");
  const { items, hasMore, loadMore, loadingMore } = useCardSearchResult();
  if (!hasMore) return null;
  // 読み足すたびに目印を作り直して見張り直す。目印が見えたままなら、見張り始めたときの通知で続けて読み足す。
  // 見えたままだと、見張り続けても次の通知は来ないため
  return (
    <MoreMarker
      key={items.length}
      onVisible={loadMore}
      data-loading={loadingMore || undefined}
      {...props}
    />
  );
}

/** 見えたら onVisible を呼ぶ。root を渡さなくても、スクロールする領域の外に隠れている間は見えていないとみなされる。 */
function MoreMarker({ onVisible, ...props }: ComponentProps<"div"> & { onVisible: () => void }) {
  const marker = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) onVisible();
    });
    observer.observe(marker.current!);
    return () => observer.disconnect();
  }, [onVisible]);
  return <div ref={marker} {...props} />;
}

/** 前のページへ。mode="pages" で使う。前がなければ押せない。止まらない。 */
export function CardSearchPrev({ children = "前へ", ...props }: ComponentProps<typeof Button>) {
  const { offset, prev } = useCardSearchIn("pages", "CardSearchPrev");
  return (
    <Button variant="outline" size="sm" disabled={offset === 0} onClick={prev} {...props}>
      {children}
    </Button>
  );
}

/** 次のページへ。mode="pages" で使う。次がなければ押せない。読み込み中は止まる。 */
export function CardSearchNext({ children = "次へ", ...props }: ComponentProps<typeof Button>) {
  const { next } = useCardSearchIn("pages", "CardSearchNext");
  const { hasMore } = useCardSearchResult();
  return (
    <Button variant="outline" size="sm" disabled={!hasMore} onClick={next} {...props}>
      {children}
    </Button>
  );
}

/** 並べているのが何枚目から何枚目か（例: 25〜48）。読み込み中は止まる。 */
export function CardSearchRange(props: ComponentProps<"span">) {
  const { query } = useCardSearch();
  const { items, total } = useCardSearchResult();
  if (total === 0) return null;
  return (
    <span {...props}>
      {query.offset + 1}〜{query.offset + items.length}
    </span>
  );
}
