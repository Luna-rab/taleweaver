import type { NodeProps } from "@xyflow/react";
import { cn } from "cn";

import type { Card } from "@/features/canvas/domain/canvas/canvas";
import type { ObjectFlowNode } from "@/features/canvas/use-object-flow-nodes";
import { CardImage } from "@/features/catalog/components/card-image";

/** 大きさは domain/layout.ts の CARD_WIDTH・CARD_HEIGHT（150×210）とそろえる。 */
export function CardNode({ data, selected, dragging }: NodeProps<ObjectFlowNode<Card>>) {
  return (
    <div
      className={cn(
        // 角の丸さは、実物のカードの角を幅 150px に縮めた大きさにする
        // 卓に置いた実物のカードに見せるよう、接地の濃く短い影と、広く淡い影を重ねる
        "h-52.5 w-37.5 overflow-hidden rounded-[7px] bg-card shadow-[0_1px_2px_rgb(15_23_42/0.18),0_8px_18px_-8px_rgb(15_23_42/0.35)] transition-[scale,box-shadow] duration-150 ease-out motion-reduce:transition-none",
        // カードの縁と同じ色のカードでも線が溶け込まないよう、すき間を 2px 空けて囲む
        selected && "outline-2 outline-offset-2 outline-selection",
        // ドラッグしている間は、少し大きくして影を広げ、持ち上げているように見せる
        dragging && "scale-[1.02] shadow-[0_16px_32px_-8px_rgb(0_0_0/0.45)]",
      )}
    >
      <CardImage cardId={data.cardId} className="size-full" />
    </div>
  );
}
