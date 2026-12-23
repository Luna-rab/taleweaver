import type { NodeProps } from "@xyflow/react";
import { cn } from "cn";

import { frameColors } from "@/features/canvas/appearance/colors";
import { FrameLabel } from "@/features/canvas/components/frame-label";
import { MARKER } from "@/features/canvas/components/marker-filter";
import type { Frame } from "@/features/canvas/domain/canvas/canvas";
import type { ObjectFlowNode } from "@/features/canvas/use-object-flow-nodes";

/**
 * 枠。中のカードは枠の子のノードとして上に描くので、枠そのものはその後ろの台になる。
 * 選んだり動かしたりできるのは、名前の札（FrameLabel）だけ。
 * 線と中の空いたところへのマウスの操作は、ノードごと素通りさせ（use-object-flow-nodes）、囲んで選んだり
 * 右クリックしたりできるようにする。
 */
export function FrameNode({
  data,
  selected,
  dragging,
  draggable,
}: NodeProps<ObjectFlowNode<Frame>>) {
  return (
    <div
      className={cn(
        "relative size-full rounded-3xl",
        frameColors[data.color],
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
      <FrameLabel frame={data} dragging={dragging} draggable={draggable} />
    </div>
  );
}
