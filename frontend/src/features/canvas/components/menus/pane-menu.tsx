import { ClipboardPasteIcon, FrameIcon } from "lucide-react";

import { Shortcut } from "@/components/shortcut";
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuShortcut,
} from "@/components/ui/context-menu";
import { WHITE_GLASS_MENU } from "@/features/canvas/appearance/white-glass";

/** キャンバスの何もないところを右クリックしたときのメニューの中身。ContextMenu の中に置く。 */
export function PaneMenu({ onPaste, onAddFrame }: { onPaste: () => void; onAddFrame: () => void }) {
  return (
    <ContextMenuContent className={WHITE_GLASS_MENU}>
      <ContextMenuItem onClick={onPaste}>
        <ClipboardPasteIcon />
        貼り付け
        <ContextMenuShortcut>
          <Shortcut keys="mod+v" />
        </ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuItem onClick={onAddFrame}>
        <FrameIcon />
        フレームを作成
      </ContextMenuItem>
    </ContextMenuContent>
  );
}
