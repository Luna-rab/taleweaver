import { CopyIcon, GroupIcon, Trash2Icon } from "lucide-react";

import { Shortcut } from "@/components/shortcut";
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
} from "@/components/ui/context-menu";
import { WHITE_GLASS_MENU } from "@/features/canvas/appearance/white-glass";
import type { CanvasItem, CanvasObject } from "@/features/canvas/domain/canvas/canvas";

/**
 * キャンバスで選んでいるものを右クリックしたときのメニューの中身。ContextMenu の中に置く。
 * 選んでいるものの種類によって出す項目を変えるときは、items を見てここで決める。
 */
export function ObjectMenu({
  items,
  gatherable,
  onCopy,
  onGather,
  onRemove,
}: {
  /** 選んでいるもの。メニューの操作の対象。 */
  items: readonly CanvasObject[];
  /** items のうち、1 つの束にまとめられるもの。全部が同じカードでなければ空。 */
  gatherable: readonly CanvasItem[];
  onCopy: (items: readonly CanvasObject[]) => void;
  /** 束にまとめる。gatherable があるときだけ出す。 */
  onGather: (items: readonly CanvasItem[]) => void;
  onRemove: (items: readonly CanvasObject[]) => void;
}) {
  return (
    <ContextMenuContent className={WHITE_GLASS_MENU}>
      <ContextMenuItem onClick={() => onCopy(items)}>
        <CopyIcon />
        コピー
        <ContextMenuShortcut>
          <Shortcut keys="mod+c" />
        </ContextMenuShortcut>
      </ContextMenuItem>
      {gatherable.length > 0 && (
        <ContextMenuItem onClick={() => onGather(gatherable)}>
          <GroupIcon />
          まとめる
        </ContextMenuItem>
      )}
      <ContextMenuSeparator />
      <ContextMenuItem variant="destructive" onClick={() => onRemove(items)}>
        <Trash2Icon />
        削除
        <ContextMenuShortcut>
          <Shortcut keys="delete" />
        </ContextMenuShortcut>
      </ContextMenuItem>
    </ContextMenuContent>
  );
}
