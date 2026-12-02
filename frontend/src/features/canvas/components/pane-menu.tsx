import { ClipboardPasteIcon } from "lucide-react";

import { Shortcut } from "@/components/shortcut";
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuShortcut,
} from "@/components/ui/context-menu";

/** キャンバスの何もないところを右クリックしたときのメニューの中身。ContextMenu の中に置く。 */
export function PaneMenu({ onPaste }: { onPaste: () => void }) {
  return (
    <ContextMenuContent>
      <ContextMenuItem onClick={onPaste}>
        <ClipboardPasteIcon />
        貼り付け
        <ContextMenuShortcut>
          <Shortcut keys="mod+v" />
        </ContextMenuShortcut>
      </ContextMenuItem>
    </ContextMenuContent>
  );
}
