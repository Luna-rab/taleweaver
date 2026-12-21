import { ClipboardPasteIcon, FrameIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Shortcut } from "@/components/shortcut";
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuShortcut,
} from "@/components/ui/context-menu";
import { WHITE_GLASS_MENU } from "@/features/canvas/appearance/white-glass";

/** キャンバスの何もないところを右クリックしたときのメニューの中身。ContextMenu の中に置く。 */
export function PaneMenu({ onPaste, onAddFrame }: { onPaste: () => void; onAddFrame: () => void }) {
  const { t } = useTranslation();
  return (
    <ContextMenuContent className={WHITE_GLASS_MENU}>
      <ContextMenuItem onClick={onPaste}>
        <ClipboardPasteIcon />
        {t("canvas.paste")}
        <ContextMenuShortcut>
          <Shortcut keys="mod+v" />
        </ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuItem onClick={onAddFrame}>
        <FrameIcon />
        {t("canvas.addFrame")}
      </ContextMenuItem>
    </ContextMenuContent>
  );
}
