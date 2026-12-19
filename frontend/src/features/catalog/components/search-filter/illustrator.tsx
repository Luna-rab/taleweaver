import type { ReactNode } from "react";

import { useCardFilterOptions } from "@/features/catalog/use-card-filter-options";
import { useCardSearchFilter } from "@/features/catalog/use-card-search";
import { PHRASE_LENGTH } from "@/infrastructure/http/card-filter";

/** SearchFilterIllustrator が children に渡す、Autocomplete の Root の props。 */
export type SearchFilterIllustratorProps = {
  items: readonly string[];
  value: string;
  onValueChange: (value: string) => void;
};

/**
 * イラストレーターの欄を、名前の候補を出す Autocomplete で組むための props を children に渡す。
 * 名前の一部でも探せるので、候補は選ばせるのではなく打つ手助けにする。打ち終えるまで待ってから探し直す。
 * 選択肢を読む間は止まる。
 */
export function SearchFilterIllustrator({
  children,
}: {
  children: (props: SearchFilterIllustratorProps) => ReactNode;
}) {
  const { illustrators } = useCardFilterOptions();
  const { filter, change } = useCardSearchFilter();
  return children({
    items: illustrators,
    value: filter.illustrator ?? "",
    onValueChange: (illustrator) => change({ illustrator: illustrator.slice(0, PHRASE_LENGTH) }),
  });
}
