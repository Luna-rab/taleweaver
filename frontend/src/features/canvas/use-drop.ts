import { useState } from "react";

import type { Canvas } from "@/features/canvas/domain/canvas/canvas";
import type { Move } from "@/features/canvas/domain/commands/move";
import type { CanvasEdit, OpenedCanvas } from "@/features/canvas/use-canvas";
import { type Pointer, useFlowPoint } from "@/features/canvas/use-flow-point";

/**
 * ドラッグして落とす操作。preview は、今離したときのキャンバス。枠の中の並び替えを、離す前に見せるのに使う。
 */
export function useDrop({
  dropPreview,
  edit,
}: {
  dropPreview: OpenedCanvas["dropPreview"];
  edit: CanvasEdit;
}) {
  const flowPoint = useFlowPoint();
  // キャンバスは、描くたびではなくマウスが動いたときだけ作る。ほかの人のカーソルが動くたびに描き直すため
  const [preview, setPreview] = useState<Canvas | null>(null);
  return {
    preview,
    onDragOver: (moves: readonly Move[], pointer: Pointer) =>
      setPreview(dropPreview(moves, flowPoint(pointer))),
    // 離したときのマウスの先にあるものを見て、枠に入れるか動かすかを決める
    onDrop: (moves: readonly Move[], pointer: Pointer) => {
      setPreview(null);
      edit.drop(moves, flowPoint(pointer));
    },
  };
}
