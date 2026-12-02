import type { Node, OnNodesChange } from "@xyflow/react";
import { useState } from "react";

import type { Move } from "@/features/canvas/adapters/canvas-document";
import type { Canvas, CanvasObject } from "@/features/canvas/domain/model";
import { compareStackOrder } from "@/features/canvas/domain/stack-order";

/** オブジェクトの種類ごとのノード。ノードの type に kind を使い、nodeTypes で種類ごとのコンポーネントを選ばせる。 */
export type ObjectFlowNode<O extends CanvasObject = CanvasObject> = O extends CanvasObject
  ? Node<O, O["kind"]>
  : never;

/**
 * キャンバスを React Flow のノードにする。位置の正本はキャンバスにあり、ドラッグを終えたときに onMove で書き戻す。
 * React Flow のノードには、キャンバスに持たせない状態（選択・ドラッグ中の位置・測った大きさ）だけを残す。
 * 測った大きさ（measured）を返さないと、React Flow はノードを表示しない。
 */
export function useObjectFlowNodes(canvas: Canvas, onMove: (moves: readonly Move[]) => void) {
  const [view, setView] = useState<readonly ObjectFlowNode[]>([]);
  const viewById = new Map(view.map((n) => [n.id, n]));

  const toNode = (o: CanvasObject): ObjectFlowNode => {
    const v = viewById.get(o.id);
    return {
      id: o.id,
      type: o.kind,
      data: o,
      position: v?.dragging ? v.position : o.position,
      selected: v?.selected,
      dragging: v?.dragging,
      measured: v?.measured,
    };
  };
  // 重なり順の下から並べ、その番号を zIndex にする。ドラッグしているものは、落とす前から上に描く。
  // 落とすと動かしたものとしていちばん上に重なるので、落としたときに上下が入れ替わって見えない
  const objectCount = canvas.objects.length;
  const nodes = canvas.objects.toSorted(compareStackOrder).map((o, i) => {
    const node = toNode(o);
    return { ...node, zIndex: node.dragging ? objectCount + i : i };
  });

  const onNodesChange: OnNodesChange<ObjectFlowNode> = (changes) => {
    const next = changes.applyTo(nodes);
    setView(next);

    // dragging が false の位置の変化は、ドラッグの終わりと矢印キーでの移動
    const settled = new Set(
      changes.toArray().flatMap((c) => (c.type === "position" && !c.dragging ? [c.id] : [])),
    );
    // React Flow のノードの id はただの string なので、data に持たせたオブジェクトの id を使う
    const moves = next
      .filter((n) => settled.has(n.id))
      .map((n) => ({ id: n.data.id, to: n.position, z: n.data.z }));
    if (moves.length > 0) onMove(moves);
  };

  /**
   * 渡したオブジェクトだけを選ぶ。React Flow には、すべてを選ぶ操作がないので、それにも使う。
   * 書いたばかりでまだキャンバスに届いていないオブジェクト（貼り付けたもの）も選べる。
   * 届いたときに、ここで選んだ状態のノードと突き合わせる。
   */
  const select = (objects: readonly CanvasObject[]) => {
    const ids = new Set<string>(objects.map((o) => o.id));
    setView([
      ...nodes.filter((n) => !ids.has(n.id)).map((n) => ({ ...n, selected: false })),
      ...objects.map((o) => ({ ...toNode(o), selected: true })),
    ]);
  };

  const selected = nodes.filter((n) => n.selected).map((n) => n.data);

  return { nodes, onNodesChange, select, selected };
}
