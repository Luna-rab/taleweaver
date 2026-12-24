import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";

import { SCREEN_POPUP } from "@/components/screen-control";
import { Shortcut } from "@/components/shortcut";
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
} from "@/components/ui/context-menu";

/** キャンバスを右クリックしたときのメニュー。見た目を枠のパネル（FramePanel）とそろえる。ContextMenu の中に置く。 */
export function CanvasMenu({ children }: { children: ReactNode }) {
  return (
    <ContextMenuContent className={cn(SCREEN_POPUP, "min-w-44")}>{children}</ContextMenuContent>
  );
}

export function CanvasMenuItem({
  keys,
  children,
  ...props
}: {
  /** 同じ操作のショートカット。Shortcut と同じ書き方で渡す。 */
  keys?: string;
} & Pick<ComponentProps<typeof ContextMenuItem>, "children" | "variant" | "onClick">) {
  return (
    <ContextMenuItem
      // 高さ・文字・絵の大きさを、枠のパネルのボタン（Button の sm）とそろえる
      className="h-7 cursor-pointer px-2.5 text-[0.8rem] font-medium [&_svg:not([class*='size-'])]:size-3.5"
      {...props}
    >
      {children}
      {keys !== undefined && (
        <ContextMenuShortcut className="pl-4">
          <Shortcut keys={keys} />
        </ContextMenuShortcut>
      )}
    </ContextMenuItem>
  );
}

export function CanvasMenuSeparator() {
  return <ContextMenuSeparator className="mx-0 my-1.5 bg-foreground/10" />;
}
