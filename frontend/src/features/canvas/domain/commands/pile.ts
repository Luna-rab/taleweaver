import { type CanvasObjectId, newCanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import {
  type Canvas,
  type CanvasItem,
  interpretCanvas,
} from "@/features/canvas/domain/canvas/canvas";
import { drawOrder, itemAt, topLevelAmong } from "@/features/canvas/domain/canvas/queries";
import { move } from "@/features/canvas/domain/commands/arrange";
import type { Move } from "@/features/canvas/domain/commands/move";
import { raiseAsDrawn, tidy } from "@/features/canvas/domain/commands/shared";
import { memberPositions } from "@/features/canvas/domain/layout";
import type { Position } from "@/features/canvas/domain/position";
import { type CanvasChange, noChange } from "@/features/canvas/domain/raw/change";
import type { RawCanvas, RawPile } from "@/features/canvas/domain/raw/raw-canvas";
import { raise } from "@/features/canvas/domain/raw/stack-order";

// 束を作る・解く操作。ドラッグ中に束になる相手を見せる dropTargetAt も、離したときの drop と同じ判定
// （landingAt）を使うよう、ここに置く。

/** ドラッグしたものを point で離したときに起きること。 */
type Landing =
  | { readonly kind: "empty" }
  /** 束の中のカードを、同じ束の上で離した。何もしない。 */
  | { readonly kind: "same-pile" }
  /** target の上に重ねて束にする。 */
  | { readonly kind: "join"; readonly target: CanvasItem };

/**
 * point に描かれているもののうち、いちばん上のもので決める。ドラッグしているものと、
 * ほかの人がドラッグしていてロックしているもの（locked）は見ない。
 */
function landingAt(
  canvas: Canvas,
  dragged: readonly CanvasObjectId[],
  point: Position,
  locked: ReadonlySet<CanvasObjectId>,
): Landing {
  const target = itemAt(canvas, point, new Set([...dragged, ...locked]));
  if (target === undefined) return { kind: "empty" };
  const inTarget = new Set(target.kind === "pile" ? target.cards.map((c) => c.id) : []);
  return dragged.every((id) => inTarget.has(id)) ? { kind: "same-pile" } : { kind: "join", target };
}

/** ドラッグしたものを point で離すと束に入る相手。ドラッグしている間、相手を見せるのに使う。 */
export function dropTargetAt(
  canvas: Canvas,
  dragged: readonly CanvasObjectId[],
  point: Position,
  locked: ReadonlySet<CanvasObjectId>,
): CanvasItem | undefined {
  const landing = landingAt(canvas, dragged, point, locked);
  return landing.kind === "join" ? landing.target : undefined;
}

/**
 * ドラッグしたものを、マウスの先が point の位置で離す。
 * - 先がカードか束で、それが束にしてよいと決まった相手（armed）なら、落としたものをその上に重ねて 1 つの束にする。
 *   落としたのが束なら、中のカードを入れる。
 * - 束の中のカードを、同じ束の上に落としたら、何もしない。
 * - それ以外は、落とした位置に動かす。カードの上でも、重ねて置くだけにする。束の中のカードは束から出る。
 *
 * ほかの人がドラッグしているもの（locked）は、先にあっても見ない。Yjs の上ではドラッグを始める前の位置にあり、
 * 見えている位置と違うため。
 */
export function drop(
  raw: RawCanvas,
  moves: readonly Move[],
  point: Position,
  armed: CanvasObjectId | null,
  locked: ReadonlySet<CanvasObjectId>,
  newId: () => CanvasObjectId = newCanvasObjectId,
): CanvasChange {
  const landing = landingAt(
    interpretCanvas(raw),
    moves.map((m) => m.id),
    point,
    locked,
  );
  switch (landing.kind) {
    case "same-pile":
      return noChange;
    case "join":
      if (landing.target.id === armed) return join(raw, moves, landing.target, newId);
      return move(raw, moves);
    case "empty":
      return move(raw, moves);
  }
}

/**
 * 選んだカードと束を 1 つの束にまとめる。いちばん下に描いているものの位置に、描いている上下の順で重ねる。
 * できた束は、ほかの置いたものと同じく、いちばん上に重なる。
 * 束を選んでいたら、中のカードを入れる。まとめるものが 2 つ未満なら何もしない。
 */
export function gather(
  raw: RawCanvas,
  ids: readonly CanvasObjectId[],
  newId: () => CanvasObjectId = newCanvasObjectId,
): CanvasChange {
  const [bottom, ...rest] = topLevelAmong(interpretCanvas(raw), ids);
  if (bottom === undefined || rest.length === 0) return noChange;
  return join(
    raw,
    rest.map((i) => ({ id: i.id, to: i.position })),
    bottom,
    newId,
  );
}

/** ドラッグしたものを target の上に重ねて、1 つの束にする。 */
function join(
  raw: RawCanvas,
  moves: readonly Move[],
  target: CanvasItem,
  newId: () => CanvasObjectId,
): CanvasChange {
  const canvas = interpretCanvas(raw);
  const ids = new Set(moves.map((m) => m.id));
  const dragged = drawOrder(canvas).filter((i) => ids.has(i.id));
  // 束とその中のカードを両方ドラッグすると、同じカードが 2 回入るので 1 回にする
  const joining = [
    ...new Map(
      dragged.flatMap((i) => (i.kind === "pile" ? i.cards : [i])).map((c) => [c.id, c]),
    ).values(),
  ];
  const raisedCards = raiseAsDrawn(raw, joining);

  // 相手が束なら、その束に入れる。カードなら、そのカードの位置に新しい束を作り、相手を下にする。
  // どちらも、束は置いたものとしていちばん上に重ねる
  const into =
    target.kind === "pile"
      ? { id: target.id, bottom: target.cards.filter((c) => !ids.has(c.id)), isNew: false }
      : { id: newId(), bottom: [target], isNew: true };
  const [pile] = raise<RawPile>(
    [{ id: into.id, kind: "pile", position: target.position, z: 0 }],
    [...raw.objects, ...raisedCards],
  );
  const positions = memberPositions([...into.bottom, ...raisedCards], pile.position);
  const zOf = new Map(raisedCards.map((c) => [c.id, c.z]));

  return tidy(raw, {
    add: into.isNew ? [pile] : [],
    update: [
      ...(into.isNew ? [] : [{ id: pile.id, z: pile.z }]),
      ...positions.map(({ card, position }) => ({
        id: card.id,
        position,
        pile: pile.id,
        ...(zOf.has(card.id) ? { z: zOf.get(card.id) } : {}),
      })),
    ],
    remove: dragged.flatMap((i) => (i.kind === "pile" ? [i.id] : [])),
  });
}

/** 束を解き、中のカードを、描いていた位置のまま、ばらばらのカードに戻す。 */
export function dissolve(raw: RawCanvas, piles: readonly CanvasObjectId[]): CanvasChange {
  const dissolving = topLevelAmong(interpretCanvas(raw), piles).flatMap((i) =>
    i.kind === "pile" ? [i] : [],
  );
  const raised = raiseAsDrawn(
    raw,
    dissolving.flatMap((p) => p.cards),
  );
  return {
    add: [],
    update: raised.map((c) => ({ id: c.id, position: c.position, z: c.z, pile: null })),
    remove: dissolving.map((p) => p.id),
  };
}
