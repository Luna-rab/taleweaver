import { createContext, use } from "react";

import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";

/**
 * テキストを触っている途中の、まだ書いていない状態。ノードは React Flow の nodeTypes から描かれ、props で
 * 渡せないので、canvas-view が context で配る。
 */
type TextEditing = {
  /** 中身を打っているテキスト。幅を変えているテキストと合わせてほかの人に配り、その間はほかの人から触れないようにする。 */
  readonly editing: CanvasObjectId | null;
  readonly setEditing: (id: CanvasObjectId | null) => void;
  readonly setResizing: (id: CanvasObjectId | null) => void;
  /**
   * トレイの段で打っている途中の文字の大きさ。選んでいるテキストを、書く前にこの大きさで見せる。
   * 打っていなければ null。自分の画面だけで見せ、ほかの人には配らない。
   */
  readonly fontSizePreview: number | null;
};

export const TextEditingContext = createContext<TextEditing | null>(null);

/** 打っているテキストを読む。TextEditingContext の下で呼ぶ。 */
export function useTextEditing(): TextEditing {
  const editing = use(TextEditingContext);
  if (editing === null) throw new Error("useTextEditing は TextEditingContext の下で呼ぶ");
  return editing;
}
