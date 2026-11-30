import type { NodeProps } from "@xyflow/react";
import { cn } from "cn";

import type { CardFlowNode } from "@/features/canvas/use-card-flow-nodes";
import { CardImage } from "@/features/catalog/components/card-image";

/** カードの画像は 500×700 で届く。キャンバスでは 0.3 倍で表示する。 */
export const CARD_WIDTH = 150;
export const CARD_HEIGHT = 210;

export function CardNode({ data, selected }: NodeProps<CardFlowNode>) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-md border-2 bg-card shadow-sm",
        selected ? "border-primary" : "border-transparent",
      )}
      style={{ width: CARD_WIDTH, height: CARD_HEIGHT }}
    >
      <CardImage cardId={data.cardId} className="size-full" />
    </div>
  );
}
