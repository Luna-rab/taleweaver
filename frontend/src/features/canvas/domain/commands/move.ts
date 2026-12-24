import type { CardPrint } from "@/domain/value-objects/card-print";
import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import { type Canvas, interpretCanvas } from "@/features/canvas/domain/canvas/canvas";
import { frameAt, frameById, frameContaining } from "@/features/canvas/domain/canvas/queries";
import type { CardCatalog } from "@/features/canvas/domain/catalog-card";
import { addCard } from "@/features/canvas/domain/commands/add";
import { enterFrame } from "@/features/canvas/domain/commands/frame";
import { settle } from "@/features/canvas/domain/commands/settle";
import type { Move, Position } from "@/features/canvas/domain/position";
import {
  applyChange,
  type CanvasChange,
  combine,
  noChange,
  type ObjectPatch,
} from "@/features/canvas/domain/raw/change";
import type { RawCanvas } from "@/features/canvas/domain/raw/raw-canvas";
import { compareStackOrder, raise } from "@/features/canvas/domain/raw/stack-order";

// ものを動かす操作と、ドラッグしたものを離す操作。

/**
 * オブジェクトを、互いの上下を保ったまま動かし、いちばん上に重ねる。枠の中のカードを動かすと枠から出る。
 * 枠を動かすと、中のカードも一緒に動く。動かした枠の中のカードが moves に入っていても、枠から出さない。
 */
export function move(raw: RawCanvas, catalog: CardCatalog, moves: readonly Move[]): CanvasChange {
  const canvas = interpretCanvas(raw, catalog);
  const toOf = new Map(moves.map((m) => [m.id, m.to]));
  const moved = raw.objects
    .flatMap((o) => {
      const to = toOf.get(o.id);
      const frame = frameContaining(canvas, o.id);
      const movesWithFrame = frame !== undefined && toOf.has(frame.id);
      return to === undefined || movesWithFrame ? [] : [{ ...o, position: to }];
    })
    .toSorted(compareStackOrder);
  return settle(raw, catalog, {
    ...noChange,
    update: raise(moved, raw.objects).map(({ id, kind, position, z }): ObjectPatch =>
      // 枠・線・テキストは枠に入らない
      kind === "card" ? { id, kind, position, z, frame: null } : { id, kind, position, z },
    ),
  });
}

/**
 * ドラッグしているもの。キャンバスにあるものを動かしているか、キャンバスの外（「カードを追加」のパネル）からカードを持ってきているか。
 * 持ってきたカードの id は、離したときに呼ぶ側が振る。置いたカードを、届く前に選ぶため。
 */
export type Dragged =
  | { readonly kind: "objects"; readonly moves: readonly Move[] }
  | { readonly kind: "card"; readonly id: CanvasObjectId; readonly print: CardPrint };

/**
 * ドラッグしたものを point で離す。持ってきたカードは、中心が point に来るよう置いてから、キャンバスにあるものと
 * 同じく離す。枠の上なら枠に入れる。
 *
 * ほかの人がドラッグしているもの（locked）は、先にあっても見ない。Yjs の上ではドラッグを始める前の位置にあり、
 * 見えている位置と違うため。
 */
export function drop(
  raw: RawCanvas,
  catalog: CardCatalog,
  dragged: Dragged,
  point: Position,
  locked: ReadonlySet<CanvasObjectId>,
): CanvasChange {
  switch (dragged.kind) {
    case "objects":
      return dropObjects(raw, catalog, dragged.moves, point, locked);
    case "card": {
      const added = addCard(raw, catalog, dragged.print, point, () => dragged.id);
      const moves = added.add.map((o) => ({ id: o.id, to: o.position }));
      return combine(added, dropObjects(applyChange(raw, added), catalog, moves, point, locked));
    }
  }
}

/**
 * キャンバスにあるものを point で離す。
 * - 先が枠の中なら、カードを枠に入れる（enterFrame）。枠は枠に入れないので、枠をドラッグしていたら入れずに動かす。
 *   線とテキストも枠に入らないので、カードと一緒にドラッグしていたら、落とした位置に動かす。
 * - それ以外は、落とした位置に動かす。カードの上でも、重ねて置くだけにする。枠の中のカードは枠から出る。
 */
function dropObjects(
  raw: RawCanvas,
  catalog: CardCatalog,
  moves: readonly Move[],
  point: Position,
  locked: ReadonlySet<CanvasObjectId>,
): CanvasChange {
  const canvas = interpretCanvas(raw, catalog);
  const cardIds = new Set(canvas.cards.map((c) => c.id));
  const cards = moves.filter((m) => cardIds.has(m.id));
  const frame =
    cards.length === 0 || moves.some((m) => frameById(canvas, m.id) !== undefined)
      ? undefined
      : frameAt(canvas, point, locked);
  if (frame === undefined) return move(raw, catalog, moves);

  const entered = enterFrame(raw, catalog, canvas, frame, cards, point);
  const drawings = moves.filter((m) => !cardIds.has(m.id));
  return drawings.length === 0
    ? entered
    : combine(entered, move(applyChange(raw, entered), catalog, drawings));
}

/**
 * ドラッグしているものを今 point で離したら、どう描くか。ドラッグしている間に、枠の中の並び替えと枠の大きさを
 * 先に見せるのに使う。
 */
export const dropPreview = (
  raw: RawCanvas,
  catalog: CardCatalog,
  dragged: Dragged,
  point: Position,
  locked: ReadonlySet<CanvasObjectId>,
): Canvas => interpretCanvas(applyChange(raw, drop(raw, catalog, dragged, point, locked)), catalog);
