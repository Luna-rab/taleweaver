import { type CanvasObjectId, newCanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import {
  type Canvas,
  type CanvasItem,
  type Frame,
  interpretCanvas,
} from "@/features/canvas/domain/canvas/canvas";
import {
  drawOrder,
  frameAt,
  frameById,
  frameContaining,
  itemAt,
  topLevelAmong,
} from "@/features/canvas/domain/canvas/queries";
import type { CardCatalog } from "@/features/canvas/domain/catalog-card";
import { move } from "@/features/canvas/domain/commands/arrange";
import { enterFrame } from "@/features/canvas/domain/commands/frame";
import type { Move } from "@/features/canvas/domain/commands/move";
import { raiseAsDrawn, tidy } from "@/features/canvas/domain/commands/shared";
import { memberPositions } from "@/features/canvas/domain/layout";
import type { Position } from "@/features/canvas/domain/position";
import { applyChange, type CanvasChange, noChange } from "@/features/canvas/domain/raw/change";
import type { RawCanvas, RawPile } from "@/features/canvas/domain/raw/raw-canvas";
import { raise } from "@/features/canvas/domain/raw/stack-order";

// 束を作る・解く操作と、ドラッグしたものを離す操作。ドラッグ中に束になる相手を見せる dropTargetAt も、
// 離したときの drop と同じ判定（landingAt）を使うよう、ここに置く。

/**
 * ドラッグしたものを point で離したときに起きること。frame は、束にしないときに入れる枠（なければ枠の外に置く）。
 */
type Landing =
  /** 束の中のカードを、同じ束の上で離した。何もしない。 */
  | { readonly kind: "same-pile" }
  /** target が束にしてよいと決まった相手なら、その上に重ねて束にする。 */
  | { readonly kind: "join"; readonly target: CanvasItem; readonly frame: Frame | undefined }
  | { readonly kind: "place"; readonly frame: Frame | undefined };

/**
 * point に描かれているもののうち、いちばん上のもので決める。ドラッグしているものと、
 * ほかの人がドラッグしていてロックしているもの（locked）は見ない。
 * 枠をドラッグしていたら、束にも枠にも入れない。枠は束にも枠にも入らないため。
 */
function landingAt(
  canvas: Canvas,
  dragged: readonly CanvasObjectId[],
  point: Position,
  locked: ReadonlySet<CanvasObjectId>,
): Landing {
  if (dragged.some((id) => frameById(canvas, id) !== undefined)) {
    return { kind: "place", frame: undefined };
  }
  const frame = frameAt(canvas, point, locked);
  const target = itemAt(canvas, point, new Set([...dragged, ...locked]));
  if (target === undefined) return { kind: "place", frame };
  const inTarget = new Set(target.kind === "pile" ? target.cards.map((c) => c.id) : []);
  return dragged.every((id) => inTarget.has(id))
    ? { kind: "same-pile" }
    : { kind: "join", target, frame };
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
 * - 先が枠の中なら、枠に入れる（enterFrame）。枠は枠に入れないので、枠をドラッグしていたら入れずに動かす。
 * - それ以外は、落とした位置に動かす。カードの上でも、重ねて置くだけにする。束や枠の中のものはそこから出る。
 *
 * ほかの人がドラッグしているもの（locked）は、先にあっても見ない。Yjs の上ではドラッグを始める前の位置にあり、
 * 見えている位置と違うため。
 */
export function drop(
  raw: RawCanvas,
  catalog: CardCatalog,
  moves: readonly Move[],
  point: Position,
  armed: CanvasObjectId | null,
  locked: ReadonlySet<CanvasObjectId>,
  newId: () => CanvasObjectId = newCanvasObjectId,
): CanvasChange {
  const canvas = interpretCanvas(raw, catalog);
  const landing = landingAt(
    canvas,
    moves.map((m) => m.id),
    point,
    locked,
  );
  if (landing.kind === "same-pile") return noChange;
  if (landing.kind === "join" && landing.target.id === armed) {
    return join(raw, catalog, moves, landing.target, newId);
  }
  return landing.frame === undefined
    ? move(raw, catalog, moves)
    : enterFrame(raw, catalog, canvas, landing.frame, moves, point);
}

/**
 * ドラッグしているものを今 point で離したら、どう描くか。ドラッグしている間に、枠の中の並び替えと枠の大きさを
 * 先に見せるのに使う。束にする相手が決まっているときは、束になると見せる膜と食い違うので呼ばない。
 */
export function dropPreview(
  raw: RawCanvas,
  catalog: CardCatalog,
  moves: readonly Move[],
  point: Position,
  locked: ReadonlySet<CanvasObjectId>,
): Canvas {
  return interpretCanvas(applyChange(raw, drop(raw, catalog, moves, point, null, locked)), catalog);
}

/**
 * 選んだカードと束を 1 つの束にまとめる。いちばん下に描いているものの位置に、描いている上下の順で重ねる。
 * できた束は、ほかの置いたものと同じく、いちばん上に重なる。
 * 束を選んでいたら、中のカードを入れる。まとめるものが 2 つ未満なら何もしない。
 */
export function gather(
  raw: RawCanvas,
  catalog: CardCatalog,
  ids: readonly CanvasObjectId[],
  newId: () => CanvasObjectId = newCanvasObjectId,
): CanvasChange {
  const [bottom, ...rest] = topLevelAmong(interpretCanvas(raw, catalog), ids);
  if (bottom === undefined || rest.length === 0) return noChange;
  return join(
    raw,
    catalog,
    rest.map((i) => ({ id: i.id, to: i.position })),
    bottom,
    newId,
  );
}

/** ドラッグしたものを target の上に重ねて、1 つの束にする。 */
function join(
  raw: RawCanvas,
  catalog: CardCatalog,
  moves: readonly Move[],
  target: CanvasItem,
  newId: () => CanvasObjectId,
): CanvasChange {
  const canvas = interpretCanvas(raw, catalog);
  const ids = new Set(moves.map((m) => m.id));
  const dragged = drawOrder(canvas).filter((i) => ids.has(i.id));
  // 束とその中のカードを両方ドラッグすると、同じカードが 2 回入るので 1 回にする
  const joining = [
    ...new Map(
      dragged.flatMap((i) => (i.kind === "pile" ? i.cards : [i])).map((c) => [c.id, c]),
    ).values(),
  ];
  const raisedCards = raiseAsDrawn(raw, catalog, joining);

  // 相手が束なら、その束に入れる。カードなら、そのカードの位置に新しい束を作り、相手を下にする。
  // どちらも、束は置いたものとしていちばん上に重ねる。ただし相手が枠の中にいたら、枠の中の並びで相手のいた場所に
  // 残すよう、相手の z を引き継ぐ。枠の中の並ぶ順は z で決めるため
  const into =
    target.kind === "pile"
      ? { id: target.id, bottom: target.cards.filter((c) => !ids.has(c.id)), isNew: false }
      : { id: newId(), bottom: [target], isNew: true };
  const frame = frameContaining(canvas, target.id)?.id ?? null;
  const stayingZ = raw.objects.find((o) => o.id === target.id)?.z ?? 0;
  const unraised: RawPile = {
    id: into.id,
    kind: "pile",
    position: target.position,
    z: stayingZ,
    frame,
  };
  const [pile] = frame === null ? raise([unraised], [...raw.objects, ...raisedCards]) : [unraised];
  const positions = memberPositions([...into.bottom, ...raisedCards], pile.position);
  const zOf = new Map(raisedCards.map((c) => [c.id, c.z]));

  return tidy(raw, catalog, {
    add: into.isNew ? [pile] : [],
    update: [
      ...(into.isNew ? [] : [{ id: pile.id, z: pile.z }]),
      // 束の中のカードは束の枠に従うが、束が消えたときに同じ枠に残るよう、カードにも書いておく
      ...positions.map(({ card, position }) => ({
        id: card.id,
        position,
        pile: pile.id,
        frame,
        ...(zOf.has(card.id) ? { z: zOf.get(card.id) } : {}),
      })),
    ],
    remove: dragged.flatMap((i) => (i.kind === "pile" ? [i.id] : [])),
  });
}

/**
 * 束を解き、中のカードを、描いていた位置のまま、ばらばらのカードに戻す。
 * 枠の中の束なら、中のカードは同じ枠に残り、枠の中の並びの終わりに並ぶ。
 */
export function dissolve(
  raw: RawCanvas,
  catalog: CardCatalog,
  piles: readonly CanvasObjectId[],
): CanvasChange {
  const canvas = interpretCanvas(raw, catalog);
  const dissolving = topLevelAmong(canvas, piles).flatMap((i) => (i.kind === "pile" ? [i] : []));
  const frameOf = new Map(
    dissolving.flatMap((p) => {
      const frame = frameContaining(canvas, p.id)?.id ?? null;
      return p.cards.map((c) => [c.id, frame] as const);
    }),
  );
  const raised = raiseAsDrawn(
    raw,
    catalog,
    dissolving.flatMap((p) => p.cards),
  );
  return tidy(raw, catalog, {
    add: [],
    update: raised.map((c) => ({
      id: c.id,
      position: c.position,
      z: c.z,
      pile: null,
      frame: frameOf.get(c.id) ?? null,
    })),
    remove: dissolving.map((p) => p.id),
  });
}
