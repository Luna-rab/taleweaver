import type { NodeProps } from "@xyflow/react";
import { cn } from "cn";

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
        // 角の丸さはカードと同じにし、選んだカードの線と同じ太さで引く。
        // 中のカードと見分けやすいよう、カードの選択の線（すき間 2px）より外に離す
        "size-full rounded-[7px] outline-2 outline-offset-4",
        // 束は紫の破線で囲み、ただ重なったカードと見分ける。選んだら破線を選択の線に置き換える
        selected ? "outline-solid outline-selection" : "outline-dashed outline-purple-500",
      )}
    />
  );
}
