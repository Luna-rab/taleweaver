import type { NodeProps } from "@xyflow/react";
import { cn } from "cn";

import { inkColors } from "@/features/canvas/appearance/colors";
import { placedStrokePath } from "@/features/canvas/appearance/stroke-path";
import type { Stroke } from "@/features/canvas/domain/canvas/canvas";
import type { ObjectFlowNode } from "@/features/canvas/use-object-flow-nodes";

/**
 * ペンで描いた線。囲む四角のうち、線の上だけで押せるようにする。四角全体で受けると、線の隙間から下のカードを
 * 押せなくなるため。ノードはマウスの操作を素通りさせ（use-object-flow-nodes）、線と、線の周りの見えない太い縁
 * だけで受ける。細い線でもつかみやすくするため。
 */
export function StrokeNode({ data, selected, draggable }: NodeProps<ObjectFlowNode<Stroke>>) {
  const d = placedStrokePath(data.id, data.points, data.width);
  return (
    <svg
      width={data.size.width}
      height={data.size.height}
      className={cn(
        "overflow-visible",
        inkColors[data.ink].ink,
        selected && "rounded-sm outline-2 outline-offset-2 outline-selection",
      )}
    >
      <path
        d={d}
        fill="currentColor"
        stroke="transparent"
        strokeWidth={12}
        strokeLinejoin="round"
        className={cn(draggable && "cursor-grab [pointer-events:all]")}
      />
    </svg>
  );
}
