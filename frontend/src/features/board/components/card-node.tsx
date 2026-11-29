import type { NodeProps } from "@xyflow/react";
import { cn } from "cn";
import { memo, Suspense } from "react";

import type { CardFlowNode } from "@/features/board/use-card-flow-nodes";
import { CardImage } from "@/features/catalog/components/card-image";

/** カードの画像は 500×700 で届く。ボードでは 0.3 倍で表示する。 */
export const CARD_WIDTH = 150;
export const CARD_HEIGHT = 210;

// React Flow はドラッグの 1 フレームごとに全ノードを描き直すので、memo で props が変わったカードだけにする
export const CardNode = memo(function CardNode({ data, selected }: NodeProps<CardFlowNode>) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-md border-2 bg-card shadow-sm",
        selected ? "border-primary" : "border-transparent",
      )}
      style={{ width: CARD_WIDTH, height: CARD_HEIGHT }}
    >
      <Suspense fallback={<div className="size-full bg-muted" />}>
        <CardImage cardId={data.cardId} className="size-full" />
      </Suspense>
    </div>
  );
});
