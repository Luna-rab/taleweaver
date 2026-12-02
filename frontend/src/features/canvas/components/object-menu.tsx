import { CopyIcon, Trash2Icon } from "lucide-react";

import { Shortcut } from "@/components/shortcut";
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
} from "@/components/ui/context-menu";
import type { CanvasObject } from "@/features/canvas/domain/model";

/**
 * キャンバスで選んでいるオブジェクトを右クリックしたときのメニューの中身。ContextMenu の中に置く。
 * 選んでいるオブジェクトの種類によって出す項目を変えるときは、objects を見てここで決める。
 */
export function ObjectMenu({
  objects,
  onCopy,
  onRemove,
}: {
  /** 選んでいるオブジェクト。メニューの操作の対象。 */
  objects: readonly CanvasObject[];
  onCopy: (objects: readonly CanvasObject[]) => void;
  onRemove: (objects: readonly CanvasObject[]) => void;
}) {
  return (
    <ContextMenuContent>
      <ContextMenuItem onClick={() => onCopy(objects)}>
        <CopyIcon />
        コピー
        <ContextMenuShortcut>
          <Shortcut keys="mod+c" />
        </ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuItem variant="destructive" onClick={() => onRemove(objects)}>
        <Trash2Icon />
        消す
        <ContextMenuShortcut>
          <Shortcut keys="delete" />
        </ContextMenuShortcut>
      </ContextMenuItem>
    </ContextMenuContent>
  );
}
