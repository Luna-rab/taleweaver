import { Trash2Icon } from "lucide-react";

import { Shortcut } from "@/components/shortcut";
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuShortcut,
} from "@/components/ui/context-menu";
import type { CanvasObject } from "@/features/canvas/domain/model";

/**
 * キャンバスで選んでいるオブジェクトを右クリックしたときのメニューの中身。ContextMenu の中に置く。
 * 選んでいるオブジェクトの種類によって出す項目を変えるときは、objects を見てここで決める。
 */
export function ObjectMenu({
  objects,
  onRemove,
}: {
  /** 選んでいるオブジェクト。メニューの操作の対象。 */
  objects: readonly CanvasObject[];
  onRemove: (objects: readonly CanvasObject[]) => void;
}) {
  return (
    <ContextMenuContent>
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
