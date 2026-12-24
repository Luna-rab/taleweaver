import { useState } from "react";

import type { Canvas } from "@/features/canvas/domain/canvas/canvas";
import type { Dragged } from "@/features/canvas/domain/commands/move";
import type { CanvasEdit, OpenedCanvas } from "@/features/canvas/use-canvas";
import { type Pointer, useFlowPoint } from "@/features/canvas/use-flow-point";

/**
 * ドラッグして落とす操作。キャンバスのノードのドラッグと、「カードを追加」のパネルから持ってきたカードのドラッグの両方で使う。
 * preview は、今離したときのキャンバス。枠の中の並び替えと枠の広がりを、離す前に見せるのに使う。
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
    onDragOver: (dragged: Dragged, pointer: Pointer) =>
      setPreview(dropPreview(dragged, flowPoint(pointer))),
    /** 「カードを追加」のパネルから持ってきたカードを、キャンバスの外へ出したときと、置かずにやめたとき。 */
    onDragCancel: () => setPreview(null),
    // 離したときのマウスの先にあるものを見て、枠に入れるか動かすかを決める
    onDrop: (dragged: Dragged, pointer: Pointer) => {
      setPreview(null);
      edit.drop(dragged, flowPoint(pointer));
    },
  };
}
