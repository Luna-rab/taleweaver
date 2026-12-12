import type { NodeProps } from "@xyflow/react";
import { cn } from "cn";

import { frameColors } from "@/features/canvas/appearance/colors";
import { MARKER } from "@/features/canvas/components/marker-filter";
import type { Frame } from "@/features/canvas/domain/canvas/canvas";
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
        "relative size-full rounded-3xl",
        frameColors[data.color].frame,
        selected && "outline-2 outline-offset-4 outline-selection",
      )}
    >
      {/*
        ホワイトボードにマーカーで囲い、さっと斜線を引いたように描く。太い線・細く薄い斜線・角ごとに違う丸みに、
        手描きに見せるフィルターを当てる。選んだときの線はくっきり見せたいので、フィルターはこの要素だけに当てる
      */}
      <div
        className={cn(
          "absolute inset-0 rounded-[22px_32px_18px_36px/32px_20px_36px_22px] border-4 border-current",
          "bg-[repeating-linear-gradient(135deg,color-mix(in_oklab,currentColor_14%,transparent)_0_3px,transparent_3px_16px)]",
          MARKER,
        )}
      />
      {/* つかむところ。ほかの人がドラッグしている枠は押せないようにする */}
      <div
        className={cn(
          "absolute inset-x-0 top-0 h-8",
          draggable && "pointer-events-auto cursor-grab",
        )}
      />
    </div>
  );
}
