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
        // 角の丸さは、実物のカードの角を幅 150px に縮めた大きさにする
        "h-52.5 w-37.5 overflow-hidden rounded-[7px] bg-card shadow-sm",
        // カードの縁と同じ色のカードでも線が溶け込まないよう、すき間を 2px 空けて囲む
        selected && "outline-2 outline-offset-2 outline-selection",
      )}
    >
      <CardImage cardId={data.cardId} className="size-full" />
    </div>
  );
}
