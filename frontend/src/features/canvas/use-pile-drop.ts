import { useState } from "react";

import type { Canvas } from "@/features/canvas/domain/canvas/canvas";
import type { Move } from "@/features/canvas/domain/commands/move";
import type { Position } from "@/features/canvas/domain/position";
import type { CanvasEdit, OpenedCanvas } from "@/features/canvas/use-canvas";
import { useDwell } from "@/features/canvas/use-dwell";
import { type Pointer, useFlowPoint } from "@/features/canvas/use-flow-point";

/** ドラッグしながらカードの上にこれだけとどまってから離すと、束にする（ミリ秒）。 */
const PILE_DWELL_MS = 500;

/**
 * ドラッグして落とす操作。カードや束の上に PILE_DWELL_MS とどまってから離したときだけ、束にする。
 * カードの上を通っただけで束にならないようにするため。
 * armed は束にしてよいと決まった相手で、白い膜をかけて見せるのに使う。
 * preview は、今離したときのキャンバス。枠の中の並び替えを、離す前に見せるのに使う。
 */
export function usePileDrop({
  dropTargetAt,
  dropPreview,
  edit,
}: {
  dropTargetAt: OpenedCanvas["dropTargetAt"];
  dropPreview: OpenedCanvas["dropPreview"];
  edit: CanvasEdit;
}) {
  const flowPoint = useFlowPoint();
  // ドラッグしている間の、マウスの先と、そこで離したときのキャンバス。キャンバスは、描くたびではなく
  // マウスが動いたときだけ作る。ほかの人のカーソルが動くたびに描き直すため
  const [over, setOver] = useState<{
    readonly moves: readonly Move[];
    readonly point: Position;
    readonly preview: Canvas;
  } | null>(null);
  // マウスの先にある、離すと束になりうる相手
  const hovered =
    over === null
      ? null
      : (dropTargetAt(
          over.moves.map((m) => m.id),
          over.point,
        )?.id ?? null);
  const armed = useDwell(hovered, PILE_DWELL_MS);
  return {
    armed,
    // 束にする相手が決まったら、並び替えは見せない。離すと束になり、並び替えは起きないため
    preview: over !== null && armed === null ? over.preview : null,
    onDragOver: (moves: readonly Move[], pointer: Pointer) => {
      const point = flowPoint(pointer);
      setOver({ moves, point, preview: dropPreview(moves, point) });
    },
    // 離したときのマウスの先にあるものを見て、束に入れるか動かすかを決める
    onDrop: (moves: readonly Move[], pointer: Pointer) => {
      setOver(null);
      edit.drop(moves, flowPoint(pointer), armed);
    },
  };
}
