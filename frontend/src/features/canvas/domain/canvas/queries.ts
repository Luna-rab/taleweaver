import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type {
  Canvas,
  CanvasObject,
  Frame,
  PlacedCard,
} from "@/features/canvas/domain/canvas/canvas";
import type { Size } from "@/features/canvas/domain/layout";
import type { Position } from "@/features/canvas/domain/position";

/**
 * 描くものすべてを、下から上へ描く順に並べたもの。枠はどのカードよりも下に、線とテキストはどのカードよりも上に描く。
 */
export const allObjects = (canvas: Canvas): CanvasObject[] => [
  ...canvas.frames,
  ...canvas.cards,
  ...canvas.drawings,
];

/** id の枠。枠でない id なら undefined。 */
export const frameById = (canvas: Canvas, id: CanvasObjectId): Frame | undefined =>
  canvas.frames.find((f) => f.id === id);

/** id のカードが入っている枠。枠に入っていなければ undefined。 */
export const frameContaining = (canvas: Canvas, id: CanvasObjectId): Frame | undefined =>
  canvas.frames.find((f) => f.members.includes(id));

/** 枠に入っているカードを、枠の中の並ぶ順に並べたもの。 */
export const frameMembers = (canvas: Canvas, frame: Frame): PlacedCard[] => {
  const byId = new Map(canvas.cards.map((c) => [c.id, c]));
  return frame.members.flatMap((id) => byId.get(id) ?? []);
};

/** point にある枠のうち、いちばん上のもの。except に入れたものは見ない。 */
export const frameAt = (
  canvas: Canvas,
  point: Position,
  except: ReadonlySet<CanvasObjectId>,
): Frame | undefined =>
  canvas.frames.findLast((f) => !except.has(f.id) && contains(f.position, f.size, point));

/** at に置いた size の大きさのものに、point が入っているか。 */
export const contains = (at: Position, size: Size, point: Position) =>
  point.x >= at.x &&
  point.x <= at.x + size.width &&
  point.y >= at.y &&
  point.y <= at.y + size.height;
