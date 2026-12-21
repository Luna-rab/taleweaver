import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";

import {
  useCardSearch,
  useCardSearchIn,
  useCardSearchResult,
} from "@/features/catalog/use-card-search";

// mode="pages" で、ページを前後に送る部品。

/** 前のページへ。既定は「前へ」と書いた button で、render で差し替えられる。前がなければ押せない。止まらない。 */
export function CardSearchPrev({ render, ref, ...props }: useRender.ComponentProps<"button">) {
  const { t } = useTranslation();
  const { offset, prev } = useCardSearchIn("pages", "CardSearchPrev");
  return useRender({
    render,
    ref,
    defaultTagName: "button",
    props: mergeProps<"button">(
      {
        ...(render === undefined ? { type: "button" as const } : {}),
        children: t("common.prev"),
        disabled: offset === 0,
        onClick: prev,
      },
      props,
    ),
  });
}

/** 次のページへ。既定は「次へ」と書いた button で、render で差し替えられる。次がなければ押せない。読み込み中は止まる。 */
export function CardSearchNext({ render, ref, ...props }: useRender.ComponentProps<"button">) {
  const { t } = useTranslation();
  const { next } = useCardSearchIn("pages", "CardSearchNext");
  const { hasMore } = useCardSearchResult();
  return useRender({
    render,
    ref,
    defaultTagName: "button",
    props: mergeProps<"button">(
      {
        ...(render === undefined ? { type: "button" as const } : {}),
        children: t("common.next"),
        disabled: !hasMore,
        onClick: next,
      },
      props,
    ),
  });
}

/** 並べているのが何枚目から何枚目か（例: 25〜48）。読み込み中は止まる。 */
export function CardSearchRange(props: ComponentProps<"span">) {
  const { t } = useTranslation();
  const { query } = useCardSearch();
  const { items, total } = useCardSearchResult();
  if (total === 0) return null;
  return (
    <span {...props}>
      {t("common.range", { from: query.offset + 1, to: query.offset + items.length })}
    </span>
  );
}
