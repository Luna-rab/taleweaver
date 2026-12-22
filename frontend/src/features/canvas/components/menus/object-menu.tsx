import { CopyIcon, Trash2Icon } from "lucide-react";
import { useTranslation } from "react-i18next";

import {
  CanvasMenu,
  CanvasMenuItem,
  CanvasMenuSeparator,
} from "@/features/canvas/components/menus/canvas-menu";

/** キャンバスで選んでいるものを右クリックしたときのメニューの中身。ContextMenu の中に置く。 */
export function ObjectMenu({ onCopy, onRemove }: { onCopy: () => void; onRemove: () => void }) {
  const { t } = useTranslation();
  return (
    <CanvasMenu>
      <CanvasMenuItem keys="mod+c" onClick={onCopy}>
        <CopyIcon />
        {t("canvas.copy")}
      </CanvasMenuItem>
      <CanvasMenuSeparator />
      <CanvasMenuItem keys="delete" variant="destructive" onClick={onRemove}>
        <Trash2Icon />
        {t("common.delete")}
      </CanvasMenuItem>
    </CanvasMenu>
  );
}
