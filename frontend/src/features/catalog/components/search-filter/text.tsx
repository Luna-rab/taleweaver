import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { useTranslation } from "react-i18next";

import { useCardSearchFilter } from "@/features/catalog/use-card-search";
import { PHRASE_LENGTH } from "@/infrastructure/http/card-filter";

/** 効果文の一部を打つ欄。既定は input で、render で差し替えられる。打ち終えるまで待ってから探し直す。止まらない。 */
export function SearchFilterText({ render, ref, ...props }: useRender.ComponentProps<"input">) {
  const { t } = useTranslation();
  const { filter, change } = useCardSearchFilter();
  return useRender({
    render,
    ref,
    defaultTagName: "input",
    props: mergeProps<"input">(
      {
        "aria-label": t("cardFilter.field.text"),
        value: filter.text ?? "",
        maxLength: PHRASE_LENGTH,
        onChange: (e) => change({ text: e.target.value }),
      },
      props,
    ),
  });
}
