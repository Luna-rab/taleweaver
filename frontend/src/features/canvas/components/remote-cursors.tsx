import { useViewport } from "@xyflow/react";
import { cn } from "cn";

import type { PeerCursor } from "@/features/canvas/domain/presence";
import { presenceColorClasses } from "@/features/canvas/presence-colors";

/**
 * ほかの人のカーソルを、その人の色の矢印と名前で描く。ReactFlow の中に置く。
 * 拡大しても矢印と名前の大きさを変えないよう、キャンバスと一緒には拡大せず、画面の上の位置に直して描く。
 * 位置は SVG の transform 属性で渡す。
 */
export function RemoteCursors({ cursors }: { cursors: readonly PeerCursor[] }) {
  const { x, y, zoom } = useViewport();
  return (
    // React Flow はノードを描く層を z-index 4 に置くので、その上に重ねる
    <svg className="pointer-events-none absolute inset-0 z-5 size-full overflow-visible">
      {cursors.map((c) => (
        <g key={c.client} transform={`translate(${c.at.x * zoom + x} ${c.at.y * zoom + y})`}>
          <path
            d="M0 0 L0 17 L4.5 12.5 L8 20 L11 18.5 L7.5 11.5 L13 11.5 Z"
            className={cn(presenceColorClasses[c.guest.color].fill, "stroke-white")}
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
          <foreignObject x={12} y={18} width={200} height={24} className="overflow-visible">
            <span
              className={cn(
                "inline-block rounded px-1.5 py-0.5 text-xs whitespace-nowrap text-white",
                presenceColorClasses[c.guest.color].bg,
              )}
            >
              {c.guest.name}
            </span>
          </foreignObject>
        </g>
      ))}
    </svg>
  );
}
