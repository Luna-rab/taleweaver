import { CardId } from "@/domain/value-objects/card-id";
import { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import { interpretCanvas } from "@/features/canvas/domain/canvas/canvas";
import { applyChange, type CanvasChange } from "@/features/canvas/domain/raw/change";
import type {
  RawCanvas,
  RawCard,
  RawFrame,
  RawPile,
} from "@/features/canvas/domain/raw/raw-canvas";

// domain のテストで使う、生の値の組み立て方。

export const id = CanvasObjectId;

const idOrNull = (name: string | null) => (name === null ? null : id(name));

export const card = (
  name: string,
  {
    x = 0,
    y = 0,
    z = 0,
    pile = null,
    frame = null,
  }: { x?: number; y?: number; z?: number; pile?: string | null; frame?: string | null } = {},
): RawCard => ({
  id: id(name),
  kind: "card",
  cardId: CardId(`card-${name}`),
  position: { x, y },
  z,
  pile: idOrNull(pile),
  frame: idOrNull(frame),
});

export const pile = (
  name: string,
  {
    x = 0,
    y = 0,
    z = 0,
    frame = null,
  }: { x?: number; y?: number; z?: number; frame?: string | null } = {},
): RawPile => ({
  id: id(name),
  kind: "pile",
  position: { x, y },
  z,
  frame: idOrNull(frame),
});

export const frame = (name: string, { x = 0, y = 0, z = 0 } = {}): RawFrame => ({
  id: id(name),
  kind: "frame",
  position: { x, y },
  z,
  name: `枠 ${name}`,
  color: "gray",
});

export const raw = (...objects: RawCanvas["objects"]): RawCanvas => ({ objects });

/** 変更を書いた後に描くもの。束は中のカードの名前を下から並べる。 */
export function drawn(before: RawCanvas, change: CanvasChange) {
  const canvas = interpretCanvas(applyChange(before, change));
  return canvas.items.map((i) => (i.kind === "pile" ? i.cards.map((c) => c.id) : i.id));
}

/** 変更を書いた後の、枠ごとの中のもの。並ぶ順。 */
export function framed(before: RawCanvas, change: CanvasChange) {
  const canvas = interpretCanvas(applyChange(before, change));
  return Object.fromEntries(canvas.frames.map((f) => [f.id, f.members]));
}

/** 新しい id を p1・p2・p3 の順に振る。 */
export const newIds = () => {
  const ids = ["p1", "p2", "p3"].map(id);
  return () => ids.shift() ?? id("p-more");
};
