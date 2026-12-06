import type { NodeProps } from "@xyflow/react";
import { cn } from "cn";

import type { Frame } from "@/features/canvas/domain/canvas/canvas";
import { frameColors } from "@/features/canvas/frame-colors";
import type { ObjectFlowNode } from "@/features/canvas/use-object-flow-nodes";

/**
 * 枠。中のカードと束は枠の子のノードとして上に描くので、枠そのものは中のものの後ろの台になる。
 * 名前と ▼ のメニューは、文字の大きさを拡大と縮小で変えないよう、ノードの外の札に描く（FrameLabels）。
 * 選んだり動かしたりできるのは、上の線とその下（高さ FRAME_HEADER の帯）だけ。
 * 中の空いたところへのマウスの操作は、ノードごと素通りさせ（use-object-flow-nodes）、囲んで選んだり
 * 右クリックしたりできるようにする。
 */
export function FrameNode({ data, selected, draggable }: NodeProps<ObjectFlowNode<Frame>>) {
  return (
    <div
      className={cn(
        "relative size-full rounded-xl border-4 border-current bg-current/5",
        "bg-[repeating-linear-gradient(135deg,color-mix(in_oklab,currentColor_18%,transparent)_0_8px,transparent_8px_20px)]",
        frameColors[data.color].frame,
        selected && "outline-2 outline-offset-4 outline-selection",
      )}
    >
      {/* つかむところ。ほかの人がドラッグしている枠は押せないようにする */}
      <div
        className={cn(
          "absolute inset-x-0 -top-1 h-8",
          draggable && "pointer-events-auto cursor-grab",
        )}
      />
    </div>
  );
}
