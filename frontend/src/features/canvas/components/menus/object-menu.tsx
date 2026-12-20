import { CopyIcon, Trash2Icon } from "lucide-react";

import { Shortcut } from "@/components/shortcut";
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
} from "@/components/ui/context-menu";
import { WHITE_GLASS_MENU } from "@/features/canvas/appearance/white-glass";

/** キャンバスで選んでいるものを右クリックしたときのメニューの中身。ContextMenu の中に置く。 */
export function ObjectMenu({ onCopy, onRemove }: { onCopy: () => void; onRemove: () => void }) {
  return (
    <ContextMenuContent className={WHITE_GLASS_MENU}>
      <ContextMenuItem onClick={onCopy}>
        <CopyIcon />
        コピー
        <ContextMenuShortcut>
          <Shortcut keys="mod+c" />
        </ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuItem variant="destructive" onClick={onRemove}>
        <Trash2Icon />
        削除
        <ContextMenuShortcut>
          <Shortcut keys="delete" />
        </ContextMenuShortcut>
      </ContextMenuItem>
    </ContextMenuContent>
  );
}
