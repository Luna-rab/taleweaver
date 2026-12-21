import { CopyIcon, Trash2Icon } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Shortcut } from "@/components/shortcut";
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
} from "@/components/ui/context-menu";

/** キャンバスで選んでいるものを右クリックしたときのメニューの中身。ContextMenu の中に置く。 */
export function ObjectMenu({ onCopy, onRemove }: { onCopy: () => void; onRemove: () => void }) {
  const { t } = useTranslation();
  return (
    <ContextMenuContent>
      <ContextMenuItem onClick={onCopy}>
        <CopyIcon />
        {t("canvas.copy")}
        <ContextMenuShortcut>
          <Shortcut keys="mod+c" />
        </ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuItem variant="destructive" onClick={onRemove}>
        <Trash2Icon />
        {t("common.delete")}
        <ContextMenuShortcut>
          <Shortcut keys="delete" />
        </ContextMenuShortcut>
      </ContextMenuItem>
    </ContextMenuContent>
  );
}
