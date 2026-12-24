import { Separator } from "@/components/ui/separator";

/** 横に並べた道具を分ける縦の線。ペンのトレイと枠のパネルで使う。 */
export const ToolDivider = () => (
  <Separator
    orientation="vertical"
    className="mx-1 self-center! data-vertical:h-5 bg-foreground/10"
  />
);
