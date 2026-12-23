import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import type { ReactNode } from "react";

import { useCardSearch, useCardSearchResult } from "@/features/catalog/use-card-search";
import type { Card } from "@/infrastructure/http/catalog";

/**
 * カードを children に 1 枚ずつ渡して並べる。既定は div で、render で差し替えられる。
 * pages では今のページの分、infinite では読み足した分も含めて並べる。
 * 読み込み中は止まる。条件・並べ方・ページを変えて次を読んでいる間は data-loading が付くので、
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
        onClick: () => select(card.id),
      },
      props,
    ),
  });
}

/** 合うカードがなければ children を出す。読み込み中は止まる。 */
export function CardSearchEmpty({ children }: { children: ReactNode }) {
  return useCardSearchResult().total === 0 ? children : null;
}
