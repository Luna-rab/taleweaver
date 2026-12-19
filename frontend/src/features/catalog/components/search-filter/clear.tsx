import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";

import { useCardSearchFilter } from "@/features/catalog/use-card-search";
import { countFilters } from "@/infrastructure/http/card-filter";

/** 付けている条件の数。既定は span で、render で差し替えられる。条件がなければ何も出さない。止まらない。 */
export function SearchFilterCount({ render, ref, ...props }: useRender.ComponentProps<"span">) {
  const { filter } = useCardSearchFilter();
  const count = countFilters(filter);
  return useRender({
    render,
    ref,
    defaultTagName: "span",
    enabled: count > 0,
    props: mergeProps<"span">({ children: count }, props),
  });
}

/** 条件をすべて外す。既定は button で、render で差し替えられる。条件がなければ押せない。止まらない。 */
export function SearchFilterClear({ render, ref, ...props }: useRender.ComponentProps<"button">) {
  const { filter, clear } = useCardSearchFilter();
  return useRender({
    render,
    ref,
    defaultTagName: "button",
    props: mergeProps<"button">(
      {
        ...(render === undefined ? { type: "button" as const } : {}),
        disabled: countFilters(filter) === 0,
        onClick: clear,
      },
      props,
    ),
  });
}
