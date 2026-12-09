import type { Node, OnNodesChange } from "@xyflow/react";
import { cn } from "cn";
import { useState } from "react";

import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { Canvas, CanvasObject, Frame, Pile } from "@/features/canvas/domain/canvas/canvas";
import { drawOrder } from "@/features/canvas/domain/canvas/queries";
import type { Move } from "@/features/canvas/domain/commands/move";
import { pileSize } from "@/features/canvas/domain/layout";
import type { Position } from "@/features/canvas/domain/position";
import type { PeerActivity, PresenceColor } from "@/features/canvas/domain/presence";
import { presenceColorClasses } from "@/features/canvas/presence-colors";
import type { Pointer } from "@/features/canvas/use-flow-point";

/** 描くものの種類ごとのノード。ノードの type に kind を使い、nodeTypes で種類ごとのコンポーネントを選ばせる。 */
export type ObjectFlowNode<O extends CanvasObject = CanvasObject> = O extends CanvasObject
  ? Node<O & Record<string, unknown>, O["kind"]>
  : never;

/** 描く順に並べたノード 1 つ分。parent は React Flow の親のノード（入っている枠か束）。 */
type Placement = {
  readonly object: CanvasObject;
  readonly parent: Frame | Pile | null;
};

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
 * 束の中のカードは束の子のノードに、枠の中のカードと束は枠の子のノードにする。束や枠を動かすと、
 * React Flow が子も一緒に動かす。
 * 開いている束（openPile）の中のカードだけを選んだり動かしたりでき、ほかの束の中のカードへの操作は束が受ける。
 * 枠の中のものは、枠に入っていないものと同じく選んだり動かしたりできる。
 */
export function useObjectFlowNodes({
  canvas,
  preview,
  openPile,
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
   */
  preview: Canvas | null;
  openPile: CanvasObjectId | null;
  /** 同じキャンバスを開いているほかの人。選んでいるものをその人の色で囲む。 */
  others: readonly PeerActivity[];
  /** ほかの人がドラッグしているものと、その人の今の位置。その位置に描く（useCanvas の draggedByOthers）。 */
  draggedByOthers: ReadonlyMap<CanvasObjectId, Position>;
  /** ほかの人がドラッグしているもの。選べず、動かせず、押せないようにする（useCanvas の locked）。 */
  locked: ReadonlySet<CanvasObjectId>;
  /**
   * 選んだり動かしたりできるか。ペン・消しゴム・テキストを持っている間は、どのノードもマウスを受けず、
   * キャンバスの上の操作は描く・消す・置くに使う。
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
  // 下から上へ描く順。枠はどのカードと束よりも下に、線とテキストはどのカードと束よりも上に描く。
  // React Flow は、親のノードが子のノードより前に並んでいることを求めるので、束の直後に中のカードを並べる
  const ordered: readonly Placement[] = [
    ...canvas.frames.map((frame) => ({ object: frame, parent: null })),
    ...canvas.items.flatMap((item): Placement[] => [
      { object: item, parent: frameOf.get(item.id) ?? null },
      ...(item.kind === "pile" ? item.cards.map((card) => ({ object: card, parent: item })) : []),
    ]),
    ...canvas.drawings.map((drawing) => ({ object: drawing, parent: null })),
  ];

  const previewFrames = new Map(preview?.frames.map((f) => [f.id, f]));
  const previewById = new Map<CanvasObjectId, CanvasObject>(
    preview === null ? [] : [...preview.frames, ...drawOrder(preview)].map((o) => [o.id, o]),
  );
  const shown = (o: CanvasObject) => previewById.get(o.id)?.position ?? o.position;
  const dragging = new Set(view.flatMap((v) => (v.dragging ? [v.id] : [])));

  /**
   * 選んでいるか。閉じた束は、中のカードのどれかを選んでいても選んでいるとみなす。選んだカードが束に入ったとき
   * （＋でカードが束になった、「束にする」でまとめた）に、選んでいたものが消えず、束を選んだままにするため。
   * 閉じた束の中のカードのノードは選べないので、React Flow には束だけを選んだと渡し、次の変化で view もそうなる。
   * ほかの人が、自分の選んでいるカードを束にしたときも、束を選んだことになる。
   */
  const isSelected = (o: CanvasObject): boolean =>
    viewById.get(o.id)?.selected === true ||
    (o.kind === "pile" &&
      o.id !== openPile &&
      o.cards.some((c) => viewById.get(c.id)?.selected === true));

  const toNode = ({ object: item, parent }: Placement, index: number): ObjectFlowNode => {
    const v = viewById.get(item.id);
    // ほかの人がドラッグしているもの（ロック中）と、閉じた束の中のカードは、選べず、動かせず、押せない
    const operable =
      interactive &&
      !locked.has(item.id) &&
      (parent === null || parent.kind === "frame" || parent.id === openPile);
    // ほかの人がドラッグしている間は、その人の今の位置に描く。キャンバスの上の位置で届く
    const remote = draggedByOthers.get(item.id);
    const drawn = remote ?? shown(item);
    // 子のノードの位置は、親の左上からのずれで渡す
    const at = parent === null ? drawn : minus(drawn, shown(parent));
    // 枠はドラッグしていても持ち上げない。枠はどのカードと束よりも下に描くため
    const lifted = item.kind !== "frame" && (v?.dragging === true || remote !== undefined);
    // 位置が変わったら、滑らせて動かす。並び替えで場所を空けたり、落としたものがマスに収まったりするのを見せるため。
    // ドラッグに合わせて動くもの（自分やほかの人がドラッグしているもの、その中のもの）は、遅れて付いてこないよう滑らせない
    const grandparent = parent?.kind === "pile" ? frameOf.get(parent.id) : undefined;
    // ほかの人がドラッグしているものは、中のものも含めて locked に入っている
    const followsDrag =
      dragging.has(item.id) ||
      locked.has(item.id) ||
      [parent, grandparent].some((p) => p != null && dragging.has(p.id));
    const selectedBy = remoteSelection.get(item.id);
    const common = {
      id: item.id,
      position: v?.dragging ? v.position : at,
      selected: operable && isSelected(item),
      // 枠は囲んで選ばない。枠の中のカードを囲んで選ぶと、枠にも少しかかって一緒に選ばれ、消すと枠まで消えるため。
      // 枠は帯を押して選ぶ（canvas-view の onNodeClick）
      selectable: operable && item.kind !== "frame",
      draggable: operable,
      dragging: v?.dragging,
      measured: v?.measured,
      // 描く順の番号を zIndex にする。ドラッグしているものは、落とす前から上に描く。
      // 落とすと動かしたものとしていちばん上に重なるので、落としたときに上下が入れ替わって見えない
      zIndex: lifted ? ordered.length + index : index,
      ...(parent === null ? {} : { parentId: parent.id }),
      className: cn(
        !followsDrag &&
          "transition-[transform,width,height] duration-200 ease-out motion-reduce:transition-none",
        // ほかの人の選択の枠は、自分の選択の枠（ノードの中に引く）の外側に、ノードそのものに引く
        selectedBy !== undefined && [
          "rounded-[7px] outline-2",
          item.kind === "card" ? "outline-offset-4" : "outline-offset-8",
          presenceColorClasses[selectedBy].outline,
        ],
        // 押しても下にあるもの（閉じた束なら束）が受けるよう、マウスの操作を素通りさせる。
        // React Flow がノードの style に pointer-events: all を書くので、!important で上書きする。
        // 枠は上の帯だけで受け、中の空いたところは素通りさせて、囲んで選んだり右クリックしたりできるようにする。
        // 線も、囲む四角ではなく線の上だけで受ける
        (!operable || item.kind === "frame" || item.kind === "stroke") && "pointer-events-none!",
        fading.has(item.id) && "opacity-25",
      ),
    };
    switch (item.kind) {
      case "frame": {
        // 離した後の枚数と大きさで描く
        const frame = previewFrames.get(item.id) ?? item;
        return { ...common, type: "frame", data: frame, ...frame.size };
      }
      case "pile":
        return { ...common, type: "pile", data: item, ...pileSize(item.cards.length) };
      case "card":
        return { ...common, type: "card", data: item };
      case "stroke":
        return { ...common, type: "stroke", data: item, ...item.size };
      case "text": {
        // 幅を変えている間は React Flow が持つ幅で描き、離したら書いた幅で描く
        const width = v?.resizing && v.width !== undefined ? v.width : item.width;
        return {
          ...common,
          type: "text",
          data: { ...item, width },
          resizing: v?.resizing,
          width: width ?? undefined,
        };
      }
    }
  };
  const nodes = ordered.map(toNode);

  // React Flow のノードの parentId はただの string なので、string で引く
  const parents = new Map<string, Frame | Pile>(
    [...canvas.frames, ...canvas.items.filter((i) => i.kind === "pile")].map((p) => [p.id, p]),
  );
  /** キャンバスの上の位置。束や枠の中のもののノードの位置は、親の左上からのずれなので足す。 */
  const positionOf = (n: ObjectFlowNode): Position => {
    if (n.parentId === undefined) return n.position;
    const parent = parents.get(n.parentId);
    if (parent === undefined) return n.position;
    // 親は、ドラッグ中は離した後の位置（shown）に描いている。React Flow は子の位置を、描いている親からのずれで渡す
    const at = shown(parent);
    return { x: at.x + n.position.x, y: at.y + n.position.y };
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

  return {
    nodes,
    onNodesChange,
    onDrag,
    onDragStop,
    select,
    selected,
    dragging: dragging.size > 0,
  };
}
