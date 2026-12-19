import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";

import { FILTER_LABELS } from "@/features/catalog/appearance/card-filter-names";
import { useCardSearchFilter } from "@/features/catalog/use-card-search";
import { PHRASE_LENGTH } from "@/infrastructure/http/card-filter";

/**
 * 名前を打つ欄。名前を付けると、似ている順に並べる。既定は input で、render で差し替えられる。
 * 打ち終えるまで待ってから探し直す。止まらない。
 */
export function SearchFilterName({ render, ref, ...props }: useRender.ComponentProps<"input">) {
  const { filter, change } = useCardSearchFilter();
  return useRender({
    render,
    ref,
    defaultTagName: "input",
    props: mergeProps<"input">(
      {
        "aria-label": FILTER_LABELS.name,
        value: filter.name ?? "",
        maxLength: PHRASE_LENGTH,
        onChange: (e) => change({ name: e.target.value }),
      },
      props,
    ),
  });
}
