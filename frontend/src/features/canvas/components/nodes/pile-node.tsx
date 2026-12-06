import type { NodeProps } from "@xyflow/react";
import { cn } from "cn";

import { MARKER } from "@/features/canvas/components/marker-filter";
import type { Pile } from "@/features/canvas/domain/canvas/canvas";
import type { ObjectFlowNode } from "@/features/canvas/use-object-flow-nodes";

/**
 * 束。中のカードは束の子のノードとして上に描くので、束そのものは中のカードの後ろの台になる。
 * 閉じた束では、中のカードへのマウスの操作をこの台が受け、束ごと選んだり動かしたりする。
 */
export function PileNode({ selected }: NodeProps<ObjectFlowNode<Pile>>) {
  return (
    <div
      className={cn(
        // 角の丸さはカードと同じにする。中のカードの選択の線（すき間 2px）と重ならないよう、外に離して引く
        "relative size-full rounded-[7px] outline-2 outline-offset-10",
        // 選んだら、手描きの破線の外に選択の線を引く
        selected ? "outline-solid outline-selection" : "outline-transparent",
      )}
    >
      {/*
        束は紫のマーカーで破線を引いて囲み、ただ重なったカードと見分ける。
        CSS の破線は間隔を決められないので、SVG の線で描いて間隔を広げる
      */}
      <svg
        aria-hidden
        className={cn("absolute -inset-1.5 size-[calc(100%+0.75rem)] overflow-visible", MARKER)}
      >
        <rect
          width="100%"
          height="100%"
          rx={10}
          fill="none"
          className="stroke-violet-500"
          strokeWidth={2}
          strokeDasharray="8 12"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
