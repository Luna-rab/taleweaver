import { useHotkeys } from "react-hotkeys-hook";

import { readClipboardObjects, writeClipboardObjects } from "@/features/canvas/adapters/clipboard";
import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import {
  type Canvas,
  type CanvasObject,
  interpretCanvas,
} from "@/features/canvas/domain/canvas/canvas";
import { topLevelObjects } from "@/features/canvas/domain/canvas/queries";
import { copyOf, withNewIds } from "@/features/canvas/domain/clipboard/copy";
import type { Position } from "@/features/canvas/domain/position";
import type { CanvasEdit } from "@/features/canvas/use-canvas";
import type { CanvasShortcuts } from "@/features/canvas/use-canvas-shortcuts";

/**
 * 選んでいるものをコピーし、クリップボードのものを貼り付ける。Ctrl+C・Ctrl+V（Mac では ⌘）でも動かす。
 * shortcuts は、ほかのショートカットと同じ条件で効かせるために受け取る。
 */
export function useCanvasClipboard({
  canvas,
  selected,
  edit,
  select,
  shortcuts,
}: {
  canvas: Canvas;
  selected: readonly CanvasObject[];
  edit: CanvasEdit;
  select: (ids: readonly CanvasObjectId[]) => void;
  shortcuts: CanvasShortcuts;
}) {
  const copy = (objects: readonly CanvasObject[]) =>
    void writeClipboardObjects(copyOf(canvas, objects));

  /**
   * クリップボードのものを新しい id で足し、それだけを選ぶ。at を渡せば全体の左上をそこに合わせ、
   * null ならコピーした元の位置に置く。
   */
  const paste = async (at: Position | null) => {
    const objects = withNewIds(await readClipboardObjects());
    if (objects.length === 0) return;
    edit.paste(objects, at);
    // 貼り付けたものはまだキャンバスに届いていないので、貼り付けたものだけを読み替えて、束に入っていないものを選ぶ。
    // 選ぶものを知りたいだけで、枠の中の並び順は関わらないので、カタログは空で渡す
    const pasted = interpretCanvas({ objects }, new Map());
    select(topLevelObjects(pasted).map((o) => o.id));
  };

  // 何も選んでいないときは、ページの文字のコピーに任せる
  useHotkeys("mod+c", () => copy(selected), {
    ...shortcuts,
    enabled: selected.length > 0,
  });
  useHotkeys("mod+v", () => void paste(null), shortcuts);

  return { copy, paste };
}
