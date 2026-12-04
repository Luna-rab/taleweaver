import type { Node, OnNodesChange } from "@xyflow/react";
import { cn } from "cn";
import { useState } from "react";

import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { Canvas, CanvasItem, Pile } from "@/features/canvas/domain/canvas/canvas";
import type { Move } from "@/features/canvas/domain/commands/move";
import { pileSize } from "@/features/canvas/domain/layout";
import type { Position } from "@/features/canvas/domain/position";
import type { PeerActivity, PresenceColor } from "@/features/canvas/domain/presence";
import { presenceColorClasses } from "@/features/canvas/presence-colors";
import type { Pointer } from "@/features/canvas/use-flow-point";

/** 描くものの種類ごとのノード。ノードの type に kind を使い、nodeTypes で種類ごとのコンポーネントを選ばせる。 */
export type ObjectFlowNode<I extends CanvasItem = CanvasItem> = I extends CanvasItem
  ? Node<I & Record<string, unknown>, I["kind"]>
  : never;

/** React Flow に持たせる、キャンバスにない状態。 */
type NodeView = Pick<ObjectFlowNode, "id" | "position" | "selected" | "dragging" | "measured">;

/** 指で動かしたときは、離した指の位置。 */
const pointerOf = (event: Pointer | TouchEvent): Pointer =>
  "clientX" in event ? event : event.changedTouches[0];

const minus = (a: Position, b: Position): Position => ({ x: a.x - b.x, y: a.y - b.y });

/**
 * キャンバスを React Flow のノードにする。位置の正本はキャンバスにあり、動かし終えたときに書き戻す。
 * React Flow のノードには、キャンバスに持たせない状態（選択・ドラッグ中の位置・測った大きさ）だけを残す。
 * 測った大きさ（measured）を返さないと、React Flow はノードを表示しない。
 *
 * 束の中のカードは、束の子のノードにする。束を動かすと、React Flow が子も一緒に動かす。
 * 開いている束（openPile）の中のカードだけを選んだり動かしたりでき、ほかの束の中のカードへの操作は束が受ける。
 */
export function useObjectFlowNodes({
  canvas,
  openPile,
  dropTarget,
  others,
  draggedByOthers,
  locked,
  onMove,
  onDragOver,
  onDrop,
}: {
  canvas: Canvas;
  openPile: CanvasObjectId | null;
  /** ドラッグしているものを離すと束になる相手。白い膜をかけて見せる。 */
  dropTarget: CanvasObjectId | null;
  /** 同じボードを開いているほかの人。選んでいるものをその人の色で囲む。 */
  others: readonly PeerActivity[];
  /** ほかの人がドラッグしているものと、その人の今の位置。その位置に描く（useCanvas の draggedByOthers）。 */
  draggedByOthers: ReadonlyMap<CanvasObjectId, Position>;
  /** ほかの人がドラッグしているもの。選べず、動かせず、押せないようにする（useCanvas の locked）。 */
  locked: ReadonlySet<CanvasObjectId>;
  /** 矢印キーで動かしたとき。 */
  onMove: (moves: readonly Move[]) => void;
  /** ドラッグしている間、マウスが動くたびに。to はキャンバスの上の位置。 */
  onDragOver: (moves: readonly Move[], pointer: Pointer) => void;
  /** ドラッグして落としたとき。to はキャンバスの上の位置。 */
  onDrop: (moves: readonly Move[], pointer: Pointer) => void;
}) {
  const [view, setView] = useState<readonly NodeView[]>([]);
  const viewById = new Map(view.map((n) => [n.id, n]));
  // 2 人が同じものを選んでいたら、後に並ぶ人の色で囲む
  const remoteSelection = new Map(
    others.flatMap((o) => o.selection.map((id): [string, PresenceColor] => [id, o.guest.color])),
  );
  // 下から上へ描く順。React Flow は、親のノードが子のノードより前に並んでいることを求めるので、
  // 束の直後に中のカードを並べる
  const ordered = canvas.items.flatMap((item): { item: CanvasItem; parent: Pile | null }[] =>
    item.kind === "pile"
      ? [{ item, parent: null }, ...item.cards.map((card) => ({ item: card, parent: item }))]
      : [{ item, parent: null }],
  );

  const toNode = (
    { item, parent }: { item: CanvasItem; parent: Pile | null },
    index: number,
  ): ObjectFlowNode => {
    const v = viewById.get(item.id);
    // ほかの人がドラッグしているもの（ロック中）と、閉じた束の中のカードは、選べず、動かせず、押せない
    const operable = !locked.has(item.id) && (parent === null || parent.id === openPile);
    // ほかの人がドラッグしている間は、その人の今の位置に描く。キャンバスの上の位置で届く
    const remote = draggedByOthers.get(item.id);
    const drawn = remote ?? item.position;
    // 子のノードの位置は、親の左上からのずれで渡す
    const at = parent === null ? drawn : minus(drawn, parent.position);
    const lifted = v?.dragging === true || remote !== undefined;
    const selectedBy = remoteSelection.get(item.id);
    const common = {
      id: item.id,
      position: v?.dragging ? v.position : at,
      selected: operable && v?.selected,
      selectable: operable,
      draggable: operable,
      dragging: v?.dragging,
      measured: v?.measured,
      // 描く順の番号を zIndex にする。ドラッグしているものは、落とす前から上に描く。
      // 落とすと動かしたものとしていちばん上に重なるので、落としたときに上下が入れ替わって見えない
      zIndex: lifted ? ordered.length + index : index,
      className: cn(
        // ほかの人の選択の枠は、自分の選択の枠（ノードの中に引く）の外側に、ノードそのものに引く
        selectedBy !== undefined && [
          "rounded-[7px] outline-2",
          item.kind === "pile" ? "outline-offset-8" : "outline-offset-4",
          presenceColorClasses[selectedBy].outline,
        ],
        // 押しても下にあるもの（閉じた束なら束）が受けるよう、マウスの操作を素通りさせる。
        // React Flow がノードの style に pointer-events: all を書くので、!important で上書きする
        !operable && "pointer-events-none!",
        // 離すと束になる相手のカードに、薄い白の膜をかける。相手が束なら中のカードすべてにかける。
        // 束そのものは中のカードの後ろにあり、膜が隠れるため
        item.kind === "card" &&
          (item.id === dropTarget || parent?.id === dropTarget) &&
          "after:pointer-events-none after:absolute after:inset-0 after:rounded-[7px] after:bg-white/40",
      ),
    };
    switch (item.kind) {
      case "pile":
        return { ...common, type: "pile", data: item, ...pileSize(item.cards.length) };
      case "card":
        return {
          ...common,
          type: "card",
          data: item,
          ...(parent === null ? {} : { parentId: parent.id }),
        };
    }
  };
  const nodes = ordered.map(toNode);

  /** キャンバスの上の位置。束の中のカードのノードの位置は、束の左上からのずれなので足す。 */
  const positionOf = (n: ObjectFlowNode): Position => {
    if (n.parentId === undefined) return n.position;
    const parent = canvas.items.find((i) => i.id === n.parentId);
    return parent === undefined
      ? n.position
      : { x: parent.position.x + n.position.x, y: parent.position.y + n.position.y };
  };

  const onNodesChange: OnNodesChange<ObjectFlowNode> = (changes) => {
    const next = changes.applyTo(nodes);
    setView(next);

    // dragging が false の位置の変化は、ドラッグの終わりと矢印キーでの移動。
    // ドラッグの終わりは、落とした先を見る onDragStop で書くので、ここでは前にドラッグしていなかったものだけを書く。
    // 束の中のカードを矢印キーで動かしても束からは出さず、元の位置に戻す
    const wasDragging = new Set(nodes.flatMap((n) => (n.dragging ? [n.id] : [])));
    const keyed = new Set(
      changes
        .toArray()
        .flatMap((c) =>
          c.type === "position" && !c.dragging && !wasDragging.has(c.id) ? [c.id] : [],
        ),
    );
    // React Flow のノードの id はただの string なので、data に持たせたものの id を使う
    const moves = next
      .filter((n) => keyed.has(n.id) && n.parentId === undefined)
      .map((n) => ({ id: n.data.id, to: n.position }));
    if (moves.length > 0) onMove(moves);
  };

  const onDrag = (event: Pointer | TouchEvent, dragged: readonly ObjectFlowNode[]) =>
    onDragOver(
      dragged.map((n) => ({ id: n.data.id, to: positionOf(n) })),
      pointerOf(event),
    );

  /** ドラッグを終えたとき。React Flow は位置の変化を onNodesChange に渡した後に呼ぶ。 */
  const onDragStop = (event: Pointer | TouchEvent, dragged: readonly ObjectFlowNode[]) =>
    onDrop(
      dragged.map((n) => ({ id: n.data.id, to: positionOf(n) })),
      pointerOf(event),
    );

  /**
   * 渡した id のものだけを選ぶ。React Flow には、すべてを選ぶ操作がないので、それにも使う。
   * 書いたばかりでまだキャンバスに届いていないもの（貼り付けたもの）も選べる。
   * 選んだ状態だけを持っておき、届いたときにノードと突き合わせる。ロック中のものは選ばない。
   */
  const select = (ids: readonly CanvasObjectId[]) => {
    const allowed = ids.filter((id) => !locked.has(id));
    const selecting = new Set<string>(allowed);
    // 貼り付けは、クリップボードを読むのを待ってから呼ぶ。待つ間に React Flow が測った大きさを消さないよう、
    // 描いたときの nodes ではなく、今の view の selected だけを書き換える
    setView((prev) => {
      const known = new Set(prev.map((v) => v.id));
      return [
        ...prev.map((v) => ({ ...v, selected: selecting.has(v.id) })),
        ...allowed
          .filter((id) => !known.has(id))
          .map((id) => ({ id, position: { x: 0, y: 0 }, selected: true })),
      ];
    });
  };

  const selected = nodes.filter((n) => n.selected).map((n) => n.data);

  return { nodes, onNodesChange, onDrag, onDragStop, select, selected };
}
