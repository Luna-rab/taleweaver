import type { Node, OnNodesChange } from "@xyflow/react";
import { cn } from "cn";
import { useState } from "react";

import { presenceColors } from "@/features/canvas/appearance/colors";
import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { Canvas, CanvasObject, Stroke } from "@/features/canvas/domain/canvas/canvas";
import { allObjects } from "@/features/canvas/domain/canvas/queries";
import type { Move, Position } from "@/features/canvas/domain/position";
import type { PeerActivity, PresenceColor } from "@/features/canvas/domain/presence";
import type { Pointer } from "@/features/canvas/use-flow-point";

/** 描くものの種類ごとのノード。ノードの type に kind を使い、nodeTypes で種類ごとのコンポーネントを選ばせる。 */
export type ObjectFlowNode<O extends CanvasObject = CanvasObject> = O extends CanvasObject
  ? Node<O & Record<string, unknown>, O["kind"]>
  : never;

/** 線の白い縁のノード。線のノードと同じ位置に描くだけで、選べず、動かせない。 */
export type StrokeHaloFlowNode = Node<Stroke & Record<string, unknown>, "stroke-halo">;

type CanvasFlowNode = ObjectFlowNode | StrokeHaloFlowNode;

/** React Flow に持たせる、キャンバスにない状態。幅は、テキストの幅を変えている間だけ使う。 */
type NodeView = Pick<
  ObjectFlowNode,
  "id" | "position" | "selected" | "dragging" | "measured" | "width" | "resizing"
>;

/** 指で動かしたときは、離した指の位置。 */
const pointerOf = (event: Pointer | TouchEvent): Pointer =>
  "clientX" in event ? event : event.changedTouches[0];

const minus = (a: Position, b: Position): Position => ({ x: a.x - b.x, y: a.y - b.y });

/**
 * キャンバスを React Flow のノードにする。位置の正本はキャンバスにあり、動かし終えたときに書き戻す。
 * React Flow のノードには、キャンバスに持たせない状態（選択・ドラッグ中の位置・測った大きさ）だけを残す。
 * 測った大きさ（measured）を返さないと、React Flow はノードを表示しない。
 *
 * 枠の中のカードは枠の子のノードにする。枠を動かすと、React Flow が子も一緒に動かす。
 * 枠の中のカードは、枠に入っていないカードと同じく選んだり動かしたりできる。
 */
export function useObjectFlowNodes({
  canvas,
  preview,
  others,
  draggedByOthers,
  locked,
  interactive,
  fading,
  onMove,
  onDragOver,
  onDrop,
}: {
  canvas: Canvas;
  /**
   * 自分がドラッグしている間の、今離したときのキャンバス。ドラッグしていないものはこの位置に、枠はこの大きさに描き、
   * 離す前に並び替えた後の形を見せる。ノードの組み立て（どれを描き、どれの子にするか）は canvas で決める。
   * ドラッグの途中で親を替えると、React Flow がドラッグしているノードの位置を見失うため。
   * 「カードを追加」のパネルから持ってきたカードは preview にしかないので描かない。カーソルに付けて描く（CarriedCardCursor）。
   */
  preview: Canvas | null;
  /** 同じキャンバスを開いているほかの人。選んでいるものをその人の色で囲む。 */
  others: readonly PeerActivity[];
  /** ほかの人がドラッグしているものと、その人の今の位置。その位置に描く（useCanvas の draggedByOthers）。 */
  draggedByOthers: ReadonlyMap<CanvasObjectId, Position>;
  /** ほかの人がドラッグしているもの。選べず、動かせず、押せないようにする（useCanvas の locked）。 */
  locked: ReadonlySet<CanvasObjectId>;
  /**
   * 選んだり動かしたりできるか。選ぶ道具のほかを持っている間は、ノードはマウスを受けず、
   * キャンバスの上の操作は描く・消す・置くに使う。枠の札の ▼ と名前の欄だけは、その間も押せる（FrameLabel）。
   */
  interactive: boolean;
  /** 消しゴムでなぞっている線。離すと消えるので、薄く描く。 */
  fading: ReadonlySet<CanvasObjectId>;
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
  const frameOf = new Map(canvas.frames.flatMap((f) => f.members.map((m) => [m, f])));
  // React Flow は、親のノードが子のノードより前に並んでいることを求めるが、枠を先に並べるので満たす
  const ordered = allObjects(canvas);

  const previewById = new Map<CanvasObjectId, CanvasObject>(
    preview === null ? [] : [...preview.frames, ...preview.cards].map((o) => [o.id, o]),
  );
  const shown = (o: CanvasObject) => previewById.get(o.id)?.position ?? o.position;
  const dragging = new Set(view.flatMap((v) => (v.dragging ? [v.id] : [])));

  // 線の縁の zIndex。枠とカードの番号の次に置き、線とテキストの番号は 1 つずつ後ろにずらす
  const haloZIndex = canvas.frames.length + canvas.cards.length;

  /**
   * zIndex に足す数。ドラッグしているものは、落とす前から、ほかのどれよりも上に描く。
   * 落とすと動かしたものとしていちばん上に重なるので、落としたときに上下が入れ替わって見えない。
   * 枠はドラッグしていても持ち上げない。枠はどのカードよりも下に描くため
   */
  const liftOf = (o: CanvasObject) =>
    o.kind !== "frame" && (dragging.has(o.id) || draggedByOthers.has(o.id))
      ? ordered.length + 1
      : 0;

  /** 動き方と薄さのクラス。線と、その縁とでそろえる。 */
  const motionOf = (o: CanvasObject) => {
    const parent = frameOf.get(o.id);
    // 位置が変わったら、滑らせて動かす。並び替えで場所を空けたり、落としたものがマスに収まったりするのを見せるため。
    // ドラッグに合わせて動くもの（自分やほかの人がドラッグしているもの、その中のカード）は、遅れて付いてこないよう滑らせない
    // ほかの人がドラッグしているものは、中のカードも含めて locked に入っている
    const followsDrag =
      dragging.has(o.id) || locked.has(o.id) || (parent !== undefined && dragging.has(parent.id));
    return cn(
      !followsDrag &&
        "transition-[transform,width,height] duration-200 ease-out motion-reduce:transition-none",
      fading.has(o.id) && "opacity-25",
    );
  };

  const toNode = (object: CanvasObject, index: number): ObjectFlowNode => {
    // React Flow の親のノード（入っている枠）
    const parent = frameOf.get(object.id);
    const v = viewById.get(object.id);
    // ほかの人がドラッグしているもの（ロック中）は、選べず、動かせず、押せない
    const operable = interactive && !locked.has(object.id);
    // ほかの人がドラッグしている間は、その人の今の位置に描く。キャンバスの上の位置で届く
    const drawn = draggedByOthers.get(object.id) ?? shown(object);
    // 子のノードの位置は、親の左上からのずれで渡す
    const at = parent === undefined ? drawn : minus(drawn, shown(parent));
    const selectedBy = remoteSelection.get(object.id);
    // 描く順の番号
    const order = index < haloZIndex ? index : index + 1;
    const common = {
      id: object.id,
      position: v?.dragging ? v.position : at,
      selected: operable && v?.selected === true,
      // 枠は囲んで選ばない。枠の中のカードを囲んで選ぶと、枠にも少しかかって一緒に選ばれ、消すと枠まで消えるため。
      // 枠は名前の札を押して選ぶ（canvas-view の onNodeClick）
      selectable: operable && object.kind !== "frame",
      draggable: operable,
      dragging: v?.dragging,
      measured: v?.measured,
      zIndex: liftOf(object) + order,
      ...(parent === undefined ? {} : { parentId: parent.id }),
      className: cn(
        motionOf(object),
        // ほかの人の選択の枠は、自分の選択の枠（ノードの中に引く）の外側に、ノードそのものに引く
        selectedBy !== undefined && [
          "rounded-[7px] outline-2",
          object.kind === "card" ? "outline-offset-4" : "outline-offset-8",
          presenceColors[selectedBy].outline,
        ],
        // 押しても下にあるものが受けるよう、マウスの操作を素通りさせる。
        // React Flow がノードの style に pointer-events: all を書くので、!important で上書きする。
        // 枠は名前の札だけで受け、線と中の空いたところは素通りさせて、囲んで選んだり右クリックしたりできるようにする。
        // 線も、囲む四角ではなく線の上だけで受ける
        (!operable || object.kind === "frame" || object.kind === "stroke") &&
          "pointer-events-none!",
      ),
    };
    switch (object.kind) {
      case "frame": {
        // 離した後の枚数と大きさで描く
        const frame = preview?.frames.find((f) => f.id === object.id) ?? object;
        return { ...common, type: "frame", data: frame, ...frame.size };
      }
      case "card":
        return { ...common, type: "card", data: object };
      case "stroke":
        return { ...common, type: "stroke", data: object, ...object.size };
      case "text": {
        // 幅を変えている間は React Flow が持つ幅で描き、離したら書いた幅で描く
        const width = v?.resizing && v.width !== undefined ? v.width : object.width;
        return {
          ...common,
          type: "text",
          data: { ...object, width },
          resizing: v?.resizing,
          width: width ?? undefined,
        };
      }
    }
  };
  const objectNodes = ordered.map(toNode);

  const toHalo = (node: ObjectFlowNode<Stroke>): StrokeHaloFlowNode => ({
    id: `${node.id}:halo`,
    type: "stroke-halo",
    data: node.data,
    position: node.position,
    ...node.data.size,
    // 大きさは決まっているので、測った大きさを React Flow から受け取らずに渡す
    measured: node.data.size,
    zIndex: liftOf(node.data) + haloZIndex,
    selectable: false,
    draggable: false,
    focusable: false,
    className: cn("pointer-events-none!", motionOf(node.data)),
  });
  const nodes: CanvasFlowNode[] = [
    ...objectNodes,
    ...objectNodes.flatMap((n) => (n.type === "stroke" ? [toHalo(n)] : [])),
  ];

  /** キャンバスの上の位置。枠の中のカードのノードの位置は、親の左上からのずれなので足す。 */
  const positionOf = (n: CanvasFlowNode): Position => {
    const parent = canvas.frames.find((f) => f.id === n.parentId);
    if (parent === undefined) return n.position;
    // 親は、ドラッグ中は離した後の位置（shown）に描いている。React Flow は子の位置を、描いている親からのずれで渡す
    const at = shown(parent);
    return { x: at.x + n.position.x, y: at.y + n.position.y };
  };

  const onNodesChange: OnNodesChange<CanvasFlowNode> = (changes) => {
    // 縁のノードは線のノードから毎回作るので、状態を残さない
    const next = changes.applyTo(nodes).filter((n) => n.type !== "stroke-halo");
    setView(next);

    // dragging が false の位置の変化は、ドラッグの終わりと矢印キーでの移動。
    // ドラッグの終わりは、落とした先を見る onDragStop で書くので、ここでは前にドラッグしていなかったものだけを書く。
    // 枠の中のカードを矢印キーで動かしても枠からは出さず、元の位置に戻す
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

  const onDrag = (event: Pointer | TouchEvent, dragged: readonly CanvasFlowNode[]) =>
    onDragOver(
      dragged.map((n) => ({ id: n.data.id, to: positionOf(n) })),
      pointerOf(event),
    );

  /** ドラッグを終えたとき。React Flow は位置の変化を onNodesChange に渡した後に呼ぶ。 */
  const onDragStop = (event: Pointer | TouchEvent, dragged: readonly CanvasFlowNode[]) =>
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

  const selected = objectNodes.filter((n) => n.selected).map((n) => n.data);

  return {
    nodes,
    haloZIndex,
    onNodesChange,
    onDrag,
    onDragStop,
    select,
    selected,
  };
}
