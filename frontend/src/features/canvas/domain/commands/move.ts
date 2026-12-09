import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import { type Canvas, interpretCanvas } from "@/features/canvas/domain/canvas/canvas";
import {
  frameAt,
  frameById,
  frameContaining,
  itemAt,
  pileById,
} from "@/features/canvas/domain/canvas/queries";
import type { CardCatalog } from "@/features/canvas/domain/catalog-card";
import { enterFrame } from "@/features/canvas/domain/commands/frame";
import { raiseAsDrawn, tidy } from "@/features/canvas/domain/commands/shared";
import { memberPositions } from "@/features/canvas/domain/layout";
import type { Move, Position } from "@/features/canvas/domain/position";
import {
  applyChange,
  type CanvasChange,
  combine,
  noChange,
  type ObjectPatch,
} from "@/features/canvas/domain/raw/change";
import type { RawCanvas } from "@/features/canvas/domain/raw/raw-canvas";

// ものを動かす操作と、ドラッグしたものを離す操作。

/**
 * オブジェクトを動かし、いちばん上に重ねる。束の中のカードを動かすと束から出て、枠の中のものを動かすと枠から出る。
 * 束を動かすと、中のカードの position も描いている位置に書き直す。束が消えたのにカードが残ったときに、
 * 束のあった場所に描くため。
 * 枠を動かすと、中のものも一緒に動く。動かした枠の中のものが moves に入っていても、枠から出さない。
 */
export function move(raw: RawCanvas, catalog: CardCatalog, moves: readonly Move[]): CanvasChange {
  const canvas = interpretCanvas(raw, catalog);
  const frames = new Set(
    moves.flatMap((m) => (frameById(canvas, m.id) === undefined ? [] : [m.id])),
  );
  const own = moves.filter((m) => {
    const frame = frameContaining(canvas, m.id);
    return frame === undefined || !frames.has(frame.id);
  });
  const moved = raiseAsDrawn(raw, catalog, own);
  const kindOf = new Map(raw.objects.map((o) => [o.id, o.kind]));
  return tidy(raw, catalog, {
    ...noChange,
    update: moved.flatMap(({ id, to, z }): ObjectPatch[] => {
      const kind = kindOf.get(id);
      switch (kind) {
        case undefined:
          return [];
        case "card":
          return [{ id, kind, position: to, z, pile: null, frame: null }];
        case "pile":
          return [
            { id, kind, position: to, z, frame: null },
            ...memberPositions(pileById(canvas, id)?.cards ?? [], to).map(({ card, position }) => ({
              id: card.id,
              kind: "card" as const,
              position,
            })),
          ];
        // 枠は枠に入らず、線とテキストは束にも枠にも入らない
        default:
          return [{ id, kind, position: to, z }];
      }
    }),
  });
}

/**
 * ドラッグしたものを point で離す。
 * - 開いた束の中のカードを、同じ束の上に落としたら、何もしない。
 * - 先が枠の中なら、枠に入れる（enterFrame）。枠は枠に入れないので、枠をドラッグしていたら入れずに動かす。
 * - それ以外は、落とした位置に動かす。カードや束の上でも、重ねて置くだけにする。束や枠の中のものはそこから出る。
 *   ドラッグして重ねても束にはしない（束にするのは pile.ts の操作だけ）。
 *
 * ほかの人がドラッグしているもの（locked）は、先にあっても見ない。Yjs の上ではドラッグを始める前の位置にあり、
 * 見えている位置と違うため。
 * 線とテキストは枠にも束にも入らないので、カードと一緒にドラッグしても、落とした位置に動かすだけにする。
 * この決まりはここだけで守る。枠に入れるかと元の束の上かの判定は、ドラッグしているもの全部を見るので、
 * 線とテキストを先に外しておかないと、判定ごとに外すことになるため。
 */
export function drop(
  raw: RawCanvas,
  catalog: CardCatalog,
  moves: readonly Move[],
  point: Position,
  locked: ReadonlySet<CanvasObjectId>,
): CanvasChange {
  const { items, drawings } = splitMoves(raw, moves);
  const rest = dropItems(raw, catalog, items, point, locked);
  return drawings.length === 0
    ? rest
    : combine(rest, move(applyChange(raw, rest), catalog, drawings));
}

/**
 * ドラッグしているものを今 point で離したら、どう描くか。ドラッグしている間に、枠の中の並び替えと枠の大きさを
 * 先に見せるのに使う。線とテキストは並び替えに関わらないので、離した後の位置を求めない。
 */
export function dropPreview(
  raw: RawCanvas,
  catalog: CardCatalog,
  moves: readonly Move[],
  point: Position,
  locked: ReadonlySet<CanvasObjectId>,
): Canvas {
  const { items } = splitMoves(raw, moves);
  return interpretCanvas(applyChange(raw, dropItems(raw, catalog, items, point, locked)), catalog);
}

/** 動かすものを、カード・束・枠と、線・テキストに分ける。 */
function splitMoves(raw: RawCanvas, moves: readonly Move[]) {
  const drawings = new Set(
    raw.objects.flatMap((o) => (o.kind === "stroke" || o.kind === "text" ? [o.id] : [])),
  );
  return {
    items: moves.filter((m) => !drawings.has(m.id)),
    drawings: moves.filter((m) => drawings.has(m.id)),
  };
}

/** カード・束・枠を point で離す（drop）。 */
function dropItems(
  raw: RawCanvas,
  catalog: CardCatalog,
  moves: readonly Move[],
  point: Position,
  locked: ReadonlySet<CanvasObjectId>,
): CanvasChange {
  if (moves.length === 0) return noChange;
  const canvas = interpretCanvas(raw, catalog);
  const dragged = moves.map((m) => m.id);
  if (onOwnPile(canvas, dragged, point, locked)) return noChange;
  const frame = dragged.some((id) => frameById(canvas, id) !== undefined)
    ? undefined
    : frameAt(canvas, point, locked);
  return frame === undefined
    ? move(raw, catalog, moves)
    : enterFrame(raw, catalog, canvas, frame, moves, point);
}

/** ドラッグしているのが全部、point にある束の中のカード。開いた束から取り出しかけて、元の束の上で離したとき。 */
function onOwnPile(
  canvas: Canvas,
  dragged: readonly CanvasObjectId[],
  point: Position,
  locked: ReadonlySet<CanvasObjectId>,
): boolean {
  const target = itemAt(canvas, point, new Set([...dragged, ...locked]));
  if (target?.kind !== "pile") return false;
  const inTarget = new Set(target.cards.map((c) => c.id));
  return dragged.every((id) => inTarget.has(id));
}
