import { useHotkeys } from "react-hotkeys-hook";

import { readClipboardObjects, writeClipboardObjects } from "@/features/canvas/adapters/clipboard";
import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { Canvas, CanvasObject } from "@/features/canvas/domain/canvas/canvas";
import { copyOf, withNewIds } from "@/features/canvas/domain/clipboard/copy";
import type { Position } from "@/features/canvas/domain/position";
import type { RawCanvasObject } from "@/features/canvas/domain/raw/raw-canvas";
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
  const copy = () => void writeClipboardObjects(copyOf(canvas, selected));

  /** 写したものを新しい id で足し、それだけを選ぶ。 */
  const add = (copied: readonly RawCanvasObject[], at: Position | null) => {
    const objects = withNewIds(copied);
    if (objects.length === 0) return;
    edit.paste(objects, at);
    select(objects.map((o) => o.id));
  };

  /** クリップボードのものを足す。at を渡せば全体の左上をそこに合わせ、null ならコピーした元の位置に置く。 */
  const paste = async (at: Position | null) => add(await readClipboardObjects(), at);

  /** 選んでいるものの写しを、少しずらしてすぐ近くに足す。指では貼り付ける操作がしにくいので、クリップボードを通さない。 */
  const duplicate = () => add(copyOf(canvas, selected), null);

  // 何も選んでいないときは、ページの文字のコピーに任せる
  useHotkeys("mod+c", copy, {
    ...shortcuts,
    enabled: selected.length > 0,
  });
  useHotkeys("mod+v", () => void paste(null), shortcuts);

  return { copy, paste, duplicate };
}
