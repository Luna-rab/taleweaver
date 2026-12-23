import type { ReactElement } from "react";

import { Shortcut } from "@/components/shortcut";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * 絵だけのボタンの名前と、あればキーを添える Tooltip。render の要素を、それを開くボタンにする。
 * 名前は aria-label にも付けるので、render の要素には書かない。
 */
export function LabeledTooltip({
  label,
  keys,
  render,
}: {
  label: string;
  keys?: string;
  render: ReactElement;
}) {
  return (
    <Tooltip>
      <TooltipTrigger aria-label={label} render={render} />
      <TooltipContent>
        {label}
        {keys !== undefined && <Shortcut keys={keys} />}
      </TooltipContent>
    </Tooltip>
  );
}
