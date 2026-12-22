import type { NodeProps } from "@xyflow/react";

import { placedStrokePath, strokeHalo } from "@/features/canvas/appearance/stroke-path";
import type { StrokeHaloFlowNode } from "@/features/canvas/use-object-flow-nodes";

/** ペンで描いた線の白い縁。線（StrokeNode）と分ける理由は strokeHalo に書く。 */
export function StrokeHaloNode({ data }: NodeProps<StrokeHaloFlowNode>) {
  return (
    <svg
      width={data.size.width}
      height={data.size.height}
      className="overflow-visible"
      aria-hidden="true"
    >
      <path d={placedStrokePath(data.id, data.points, data.width)} className={strokeHalo} />
    </svg>
  );
}
