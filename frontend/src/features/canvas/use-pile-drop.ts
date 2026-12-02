import { useState } from "react";

import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { Canvas } from "@/features/canvas/domain/canvas/canvas";
import type { Move } from "@/features/canvas/domain/commands/command";
import { dropTargetAt } from "@/features/canvas/domain/commands/pile";
import type { CanvasEdit } from "@/features/canvas/use-canvas";
import { useDwell } from "@/features/canvas/use-dwell";
import { type Pointer, useFlowPoint } from "@/features/canvas/use-flow-point";

/** ドラッグしながらカードの上にこれだけとどまってから離すと、束にする（ミリ秒）。 */
const PILE_DWELL_MS = 500;

/**
 * ドラッグして落とす操作。カードや束の上に PILE_DWELL_MS とどまってから離したときだけ、束にする。
 * カードの上を通っただけで束にならないようにするため。
 * armed は束にしてよいと決まった相手で、白い膜をかけて見せるのに使う。
 */
export function usePileDrop({ canvas, edit }: { canvas: Canvas; edit: CanvasEdit }) {
  const flowPoint = useFlowPoint();
  // ドラッグしている間にマウスの先にある、離すと束になりうる相手
  const [hovered, setHovered] = useState<CanvasObjectId | null>(null);
  const armed = useDwell(hovered, PILE_DWELL_MS);
  return {
    armed,
    onDragOver: (dragged: readonly CanvasObjectId[], pointer: Pointer) =>
      setHovered(dropTargetAt(canvas, dragged, flowPoint(pointer))?.id ?? null),
    // 離したときのマウスの先にあるものを見て、束に入れるか動かすかを決める
    onDrop: (moves: readonly Move[], pointer: Pointer) => {
      setHovered(null);
      edit.drop(moves, flowPoint(pointer), armed);
    },
  };
}
