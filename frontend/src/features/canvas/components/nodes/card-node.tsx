import type { NodeProps } from "@xyflow/react";
import { cn } from "cn";

import { CardFace, CardFaceBehind } from "@/features/canvas/components/card-face";
import { CountBadge } from "@/features/canvas/components/count-badge";
import { FlipButton } from "@/features/canvas/components/flip-button";
import type { PlacedCard } from "@/features/canvas/domain/canvas/canvas";
import type { ObjectFlowNode } from "@/features/canvas/use-object-flow-nodes";

/**
 * 後ろに重ねるカードの傾きと中心のずれ。手前に近い順。無造作に重ねたように見せるため、向きと幅をそろえない。
 */
const BEHIND = [
  "rotate-3 translate-x-1 -translate-y-0.5",
  "-rotate-2 -translate-x-1 translate-y-0.5",
  "-rotate-6 translate-x-0.5",
];

/** 大きさは domain/layout.ts の CARD_WIDTH・CARD_HEIGHT（150×210）とそろえる。 */
export function CardNode({ data, selected, dragging }: NodeProps<ObjectFlowNode<PlacedCard>>) {
  return (
    <div
      className={cn(
        "relative h-52.5 w-37.5 transition-[scale] duration-150 ease-out motion-reduce:transition-none",
        // ドラッグしている間は、少し大きくして影を広げ、持ち上げているように見せる
        dragging && "scale-[1.02]",
      )}
    >
      {/* 後ろに重ねるカード。手前と合わせて 4 枚まで描き、それより多い分は札の数だけで示す。奥のものから描く */}
      {BEHIND.slice(0, data.count - 1)
        .toReversed()
        .map((tilt) => (
          <CardFaceBehind
            key={tilt}
            cardId={data.cardId}
            editionId={data.editionId}
            side={data.side}
            tilt={tilt}
          />
        ))}
      <CardFace
        cardId={data.cardId}
        editionId={data.editionId}
        side={data.side}
        lifted={dragging}
        // カードの縁と同じ色のカードでも線が溶け込まないよう、すき間を 2px 空けて囲む
        className={cn(selected && "outline-2 outline-offset-2 outline-selection")}
      />
      <CountBadge id={data.id} count={data.count} open={selected} />
      <FlipButton id={data.id} cardId={data.cardId} />
    </div>
  );
}
