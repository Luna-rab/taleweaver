import { createContext, use } from "react";

import type { CanvasEdit } from "@/features/canvas/use-canvas";

/**
 * キャンバスに書く操作（useCanvas の edit）。ノードは React Flow の nodeTypes から描かれ、props で関数を
 * 渡せないので、canvas-view が context で配る。
 */
export const CanvasEditContext = createContext<CanvasEdit | null>(null);

/** キャンバスに書く操作を読む。CanvasEditContext の下で呼ぶ。 */
export function useCanvasEdit(): CanvasEdit {
  const edit = use(CanvasEditContext);
  if (edit === null) throw new Error("useCanvasEdit は CanvasEditContext の下で呼ぶ");
  return edit;
}
