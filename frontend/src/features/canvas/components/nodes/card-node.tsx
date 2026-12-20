import type { NodeProps } from "@xyflow/react";
import { cn } from "cn";

import { Badge } from "@/components/ui/badge";
import type { Card } from "@/features/canvas/domain/canvas/canvas";
import type { ObjectFlowNode } from "@/features/canvas/use-object-flow-nodes";
import { CardImage } from "@/features/catalog/components/card-image";

/**
 * 卓に置いた実物のカードに見せる面。角の丸さは、実物のカードの角を幅 150px に縮めた大きさにする。
 * 縁の黒いカード同士を重ねても境目が見えるよう、外側に細く明るい線を引く。
 */
const FACE = "size-full rounded-[7px] bg-card ring-1 ring-white/60";

/**
 * 後ろに重ねるカードの傾きと中心のずれ。手前に近い順。無造作に重ねたように見せるため、向きと幅をそろえない。
 * 時計回りは右下の角が下がって枚数の札にかかり、反時計回りは右上の角が上がって、枠の中で上の段にある札にかかるので、
 * どちらもかからない角度にする。
 */
const BEHIND = [
  "rotate-3 translate-x-1 -translate-y-0.5",
  "-rotate-2 -translate-x-1 translate-y-0.5",
  "-rotate-6 translate-x-0.5",
];

/** 大きさは domain/layout.ts の CARD_WIDTH・CARD_HEIGHT（150×210）とそろえる。 */
export function CardNode({ data, selected, dragging }: NodeProps<ObjectFlowNode<Card>>) {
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
          <div
            key={tilt}
            aria-hidden
            className={cn(FACE, "absolute inset-0 shadow-[0_1px_2px_rgb(15_23_42/0.18)]", tilt)}
          >
            <CardImage cardId={data.cardId} className="size-full rounded-[7px]" />
          </div>
        ))}
      <div
        className={cn(
          FACE,
          // 接地の濃く短い影と、広く淡い影を重ねる
          "relative shadow-[0_1px_2px_rgb(15_23_42/0.18),0_8px_18px_-8px_rgb(15_23_42/0.35)] transition-shadow duration-150 ease-out motion-reduce:transition-none",
          // カードの縁と同じ色のカードでも線が溶け込まないよう、すき間を 2px 空けて囲む
          selected && "outline-2 outline-offset-2 outline-selection",
          dragging && "shadow-[0_16px_32px_-8px_rgb(0_0_0/0.45)]",
        )}
      >
        <CardImage cardId={data.cardId} className="size-full rounded-[7px]" />
      </div>
      {/*
        枚数の札。カードは隅まで印刷があるので、重ねずに下へ置き、右端をカードの右端にそろえる。選択の線にかからないよう
        4px 空け、枠の中で下の段のカードとの間（FRAME_GAP）に収まるよう、高さを 16px にする
      */}
      <Badge className="absolute top-full right-0 mt-1 h-4 font-semibold tabular-nums">
        ×{data.count}
      </Badge>
    </div>
  );
}
