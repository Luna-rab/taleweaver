import { ClipboardPasteIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

import { CanvasMenu, CanvasMenuItem } from "@/features/canvas/components/menus/canvas-menu";

/**
 * キャンバスの何もないところを右クリックしたときのメニューの中身。ContextMenu の中に置く。
 * ショートカットの貼り付けはコピーした元の位置に置くので、位置を選んで貼れるのはここだけ。
 */
export function PaneMenu({ onPaste }: { onPaste: () => void }) {
  const { t } = useTranslation();
  return (
    <CanvasMenu>
      <CanvasMenuItem keys="mod+v" onClick={onPaste}>
        <ClipboardPasteIcon />
        {t("canvas.paste")}
      </CanvasMenuItem>
    </CanvasMenu>
  );
}
