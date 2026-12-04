import { CopyIcon, GroupIcon, Trash2Icon, UngroupIcon } from "lucide-react";

import { Shortcut } from "@/components/shortcut";
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
} from "@/components/ui/context-menu";
import type { CanvasItem, CanvasObject, Pile } from "@/features/canvas/domain/canvas/canvas";

/**
 * キャンバスで選んでいるものを右クリックしたときのメニューの中身。ContextMenu の中に置く。
 * 選んでいるものの種類によって出す項目を変えるときは、items を見てここで決める。
 */
export function ObjectMenu({
  items,
  gatherable,
  onCopy,
  onGather,
  onDissolve,
  onRemove,
}: {
  /** 選んでいるもの。メニューの操作の対象。 */
  items: readonly CanvasObject[];
  /** items のうち、束にまとめられるもの（束に入っていないカードと束）。 */
  gatherable: readonly CanvasItem[];
  onCopy: (items: readonly CanvasObject[]) => void;
  /** 束にまとめる。gatherable が 2 つ以上あるときだけ出す。 */
  onGather: (items: readonly CanvasItem[]) => void;
  /** 束を解く。選んでいるものに束があるときだけ出す。 */
  onDissolve: (piles: readonly Pile[]) => void;
  onRemove: (items: readonly CanvasObject[]) => void;
}) {
  const piles = items.filter((i) => i.kind === "pile");
  return (
    <ContextMenuContent>
      <ContextMenuItem onClick={() => onCopy(items)}>
        <CopyIcon />
        コピー
        <ContextMenuShortcut>
          <Shortcut keys="mod+c" />
        </ContextMenuShortcut>
      </ContextMenuItem>
      {gatherable.length > 1 && (
        <ContextMenuItem onClick={() => onGather(gatherable)}>
          <GroupIcon />
          束にする
        </ContextMenuItem>
      )}
      {piles.length > 0 && (
        <ContextMenuItem onClick={() => onDissolve(piles)}>
          <UngroupIcon />
          束を解く
        </ContextMenuItem>
      )}
      <ContextMenuSeparator />
      <ContextMenuItem variant="destructive" onClick={() => onRemove(items)}>
        <Trash2Icon />
        消す
        <ContextMenuShortcut>
          <Shortcut keys="delete" />
        </ContextMenuShortcut>
      </ContextMenuItem>
    </ContextMenuContent>
  );
}
