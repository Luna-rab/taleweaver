import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type {
  Canvas,
  CanvasItem,
  CanvasObject,
  Card,
  Drawing,
  Frame,
  Pile,
} from "@/features/canvas/domain/canvas/canvas";
import { pileSize, type Size } from "@/features/canvas/domain/layout";
import type { Position } from "@/features/canvas/domain/position";

/** 下から上へ描く順に、束の中のカードも含めて並べたもの。束の直後に、その中のカードが来る。 */
export function drawOrder(canvas: Canvas): CanvasItem[] {
  return canvas.items.flatMap((i) => (i.kind === "pile" ? [i, ...i.cards] : [i]));
}

/**
 * 枠以外の描くものを、下から上へ描く順に並べたもの。束の中のカードも含め、線とテキストはカードの後に来る。
 * 置いたり動かしたりしたものを、今の上下を保ったまま重ね直すのに使う。
 */
export const stackOrder = (canvas: Canvas): (CanvasItem | Drawing)[] => [
  ...drawOrder(canvas),
  ...canvas.drawings,
];

/** 選んだり写したりできる、束に入っていないものすべて。すべてを選ぶときに使う。 */
export const topLevelObjects = (canvas: Canvas): CanvasObject[] => [
  ...canvas.frames,
  ...canvas.items,
  ...canvas.drawings,
];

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

/** id の枠。枠でない id なら undefined。 */
export const frameById = (canvas: Canvas, id: CanvasObjectId): Frame | undefined =>
  canvas.frames.find((f) => f.id === id);

/** id のカードか束が入っている枠。枠に入っていなければ undefined。束の中のカードは、束の枠を見ない。 */
export const frameContaining = (canvas: Canvas, id: CanvasObjectId): Frame | undefined =>
  canvas.frames.find((f) => f.members.includes(id));

/** 枠に入っているカードと束を、枠の中の並ぶ順に並べたもの。 */
export const frameMembers = (canvas: Canvas, frame: Frame): CanvasItem[] => {
  const byId = new Map(canvas.items.map((i) => [i.id, i]));
  return frame.members.flatMap((id) => byId.get(id) ?? []);
};

/** point にある枠のうち、いちばん上のもの。except に入れたものは見ない。 */
export const frameAt = (
  canvas: Canvas,
  point: Position,
  except: ReadonlySet<CanvasObjectId>,
): Frame | undefined =>
  canvas.frames.findLast((f) => !except.has(f.id) && contains(f.position, f.size, point));

/** 描いたときの大きさ。 */
export const sizeOf = (item: CanvasItem) => pileSize(item.kind === "pile" ? item.cards.length : 1);

/** at に置いた size の大きさのものに、point が入っているか。 */
export const contains = (at: Position, size: Size, point: Position) =>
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
