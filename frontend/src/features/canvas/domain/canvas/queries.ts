import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { Canvas, CanvasItem, Card, Pile } from "@/features/canvas/domain/canvas/canvas";
import { pileSize } from "@/features/canvas/domain/layout";
import type { Position } from "@/features/canvas/domain/position";

/** 下から上へ描く順に、束の中のカードも含めて並べたもの。束の直後に、その中のカードが来る。 */
export function drawOrder(canvas: Canvas): CanvasItem[] {
  return canvas.items.flatMap((i) => (i.kind === "pile" ? [i, ...i.cards] : [i]));
}

/** id の束。中のカードがない束や、束でない id なら undefined。 */
export const pileById = (canvas: Canvas, id: CanvasObjectId): Pile | undefined =>
  canvas.items.find((i): i is Pile => i.kind === "pile" && i.id === id);

/** カード id が入っている束。束に入っていなければ undefined。 */
export const pileContaining = (canvas: Canvas, id: CanvasObjectId): Pile | undefined =>
  canvas.items.find((i): i is Pile => i.kind === "pile" && i.cards.some((c) => c.id === id));

/** ids のうち束に入っていないものを、下から上へ描く順に並べたもの。開いた束の中のカードは除く。 */
export const topLevelAmong = (canvas: Canvas, ids: readonly CanvasObjectId[]): CanvasItem[] => {
  const selected = new Set(ids);
  return canvas.items.filter((i) => selected.has(i.id));
};

/** 描いたときの大きさ。 */
const sizeOf = (item: CanvasItem) => pileSize(item.kind === "pile" ? item.cards.length : 1);

const contains = (at: Position, size: { width: number; height: number }, point: Position) =>
  point.x >= at.x &&
  point.x <= at.x + size.width &&
  point.y >= at.y &&
  point.y <= at.y + size.height;

/** point に描かれているもののうち、いちばん上のもの。except に入れたものは見ない。 */
export function itemAt(
  canvas: Canvas,
  point: Position,
  except: ReadonlySet<CanvasObjectId>,
): CanvasItem | undefined {
  return canvas.items.findLast((i) => !except.has(i.id) && contains(i.position, sizeOf(i), point));
}

/** 束の中で point に描かれているカードのうち、いちばん上のもの。 */
export function cardAt(pile: Pile, point: Position): Card | undefined {
  return pile.cards.findLast((c) => contains(c.position, pileSize(1), point));
}
