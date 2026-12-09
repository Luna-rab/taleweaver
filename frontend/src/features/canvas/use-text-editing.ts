import { createContext, use } from "react";

import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";

/**
 * 中身を打っているテキストと、幅を変えているテキスト。ノードは React Flow の nodeTypes から描かれ、props で
 * 渡せないので、canvas-view が context で配る。どちらもほかの人に配り、その間はほかの人から触れないようにする。
 */
type TextEditing = {
  readonly editing: CanvasObjectId | null;
  readonly setEditing: (id: CanvasObjectId | null) => void;
  readonly setResizing: (id: CanvasObjectId | null) => void;
};

export const TextEditingContext = createContext<TextEditing | null>(null);

/** 打っているテキストを読む。TextEditingContext の下で呼ぶ。 */
export function useTextEditing(): TextEditing {
  const editing = use(TextEditingContext);
  if (editing === null) throw new Error("useTextEditing は TextEditingContext の下で呼ぶ");
  return editing;
}
