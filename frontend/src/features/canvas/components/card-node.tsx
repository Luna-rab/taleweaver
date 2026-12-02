import type { NodeProps } from "@xyflow/react";
import { cn } from "cn";

import type { CardObject } from "@/features/canvas/domain/model";
import type { ObjectFlowNode } from "@/features/canvas/use-object-flow-nodes";
import { CardImage } from "@/features/catalog/components/card-image";

/** カードの画像は 500×700 で届く。キャンバスでは 0.3 倍で表示する。CardNode の CSS（w-[150px] h-[210px]）とそろえる。 */
export const CARD_WIDTH = 150;
export const CARD_HEIGHT = 210;

export function CardNode({ data, selected }: NodeProps<ObjectFlowNode<CardObject>>) {
  return (
    <div
      className={cn(
        "h-52.5 w-37.5 overflow-hidden rounded-md bg-card shadow-sm",
        // カードの縁は黒いので、選んだカードは白いすき間を空けて primary の縁で囲む
        selected && "ring-3 ring-primary ring-offset-2 ring-offset-background",
      )}
    >
      <CardImage cardId={data.cardId} className="size-full" />
    </div>
  );
}
