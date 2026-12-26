import type { NodeProps } from "@xyflow/react";
import { cn } from "cn";

import { frameColors } from "@/features/canvas/appearance/colors";
import { FRAME_LINE_WIDTH, frameOutline } from "@/features/canvas/appearance/frame-outline";
import { FrameLabel } from "@/features/canvas/components/frame-label";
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
        ホワイトボードにマーカーで囲い、さっと斜線を引いたように描く。斜線の地の角は、枠の線（frameOutline）の
        角にそろえ、線の下に隠れるよう 2px 内側に収める
      */}
      <div className="absolute inset-0.5 rounded-[22px_32px_18px_36px/32px_20px_36px_22px] bg-[repeating-linear-gradient(135deg,color-mix(in_oklab,currentColor_14%,transparent)_0_3px,transparent_3px_16px)]" />
      {/* 並び替えで枠の大きさが滑らかに変わる間も、線が枠に付いていくよう、枠の大きさに引き伸ばす */}
      <svg
        aria-hidden
        viewBox={`0 0 ${data.size.width} ${data.size.height}`}
        preserveAspectRatio="none"
        className="absolute inset-0 size-full overflow-visible"
      >
        <path
          d={frameOutline(data.size)}
          fill="none"
          stroke="currentColor"
          strokeWidth={FRAME_LINE_WIDTH}
        />
      </svg>
      <FrameLabel frame={data} dragging={dragging} draggable={draggable} />
    </div>
  );
}
