import type { NodeProps } from "@xyflow/react";
import { cn } from "cn";
import { useState } from "react";

import type { Frame } from "@/features/canvas/domain/canvas/canvas";
import { useCanvasEdit } from "@/features/canvas/use-canvas-edit";
import type { ObjectFlowNode } from "@/features/canvas/use-object-flow-nodes";

/**
 * 枠。中のカードと束は枠の子のノードとして上に描くので、枠そのものは中のものの後ろの台になる。
 * 選んだり動かしたりできるのは上の帯だけ。中の空いたところへのマウスの操作は、ノードごと素通りさせ
 * （use-object-flow-nodes）、囲んで選んだり右クリックしたりできるようにする。
 * 帯をダブルクリックすると名前を書き換える。
 */
export function FrameNode({ data, selected, draggable }: NodeProps<ObjectFlowNode<Frame>>) {
  const { renameFrame } = useCanvasEdit();
  const [editing, setEditing] = useState(false);
  return (
    <div
      className={cn(
        "flex size-full flex-col rounded-xl border-2 bg-muted/50",
        selected ? "border-selection" : "border-border",
      )}
    >
      <div
        className={cn(
          "flex h-10 shrink-0 items-center gap-3 px-3",
          // ほかの人がドラッグしている枠は、帯も押せないようにする
          draggable && "pointer-events-auto cursor-grab",
        )}
        onDoubleClick={() => setEditing(true)}
      >
        {editing ? (
          <input
            aria-label="枠の名前"
            // 打っている間に帯ごとドラッグしないよう、React Flow のドラッグを止める
            className="nodrag min-w-0 flex-1 rounded border bg-background px-1.5 py-0.5 text-sm"
            defaultValue={data.name}
            ref={(input) => input?.select()}
            onBlur={(event) => {
              if (event.currentTarget.value !== data.name)
                renameFrame(data, event.currentTarget.value);
              setEditing(false);
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") event.currentTarget.value = data.name;
              if (event.key === "Enter" || event.key === "Escape") event.currentTarget.blur();
            }}
          />
        ) : (
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{data.name}</span>
        )}
        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
          {data.cardCount} 枚
        </span>
      </div>
    </div>
  );
}
