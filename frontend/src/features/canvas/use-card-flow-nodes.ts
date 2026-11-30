import type { Node, OnNodesChange } from "@xyflow/react";
import { useState } from "react";

import type { Canvas, Placement, Position } from "@/features/canvas/canvas";

export type CardFlowNode = Node<Placement, "card">;

/**
 * キャンバスを React Flow のノードにする。位置の正本はキャンバスにあり、ドラッグを終えたときに onMove で書き戻す。
 * React Flow のノードには、キャンバスに持たせない状態（選択・ドラッグ中の位置・測った大きさ）だけを残す。
 * 測った大きさ（measured）を返さないと、React Flow はノードを表示しない。
 */
export function useCardFlowNodes(
  canvas: Canvas,
  onMove: (placementId: string, position: Position) => void,
) {
  const [view, setView] = useState<readonly CardFlowNode[]>([]);
  const viewById = new Map(view.map((n) => [n.id, n]));

  const nodes = canvas.placements.map((p): CardFlowNode => {
    const v = viewById.get(p.id);
    return {
      id: p.id,
      type: "card",
      data: p,
      position: v?.dragging ? v.position : p.position,
      selected: v?.selected,
      dragging: v?.dragging,
      measured: v?.measured,
    };
  });

  const onNodesChange: OnNodesChange<CardFlowNode> = (changes) => {
    const next = changes.applyTo(nodes);
    setView(next);

    // dragging が false の位置の変化は、ドラッグの終わりと矢印キーでの移動
    const settled = new Set(
      changes.toArray().flatMap((c) => (c.type === "position" && !c.dragging ? [c.id] : [])),
    );
    next.filter((n) => settled.has(n.id)).forEach((n) => onMove(n.id, n.position));
  };

  return { nodes, onNodesChange };
}
