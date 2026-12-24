import { otherSide } from "@/domain/value-objects/card-side";
import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import { type CanvasChange, noChange } from "@/features/canvas/domain/raw/change";
import type { RawCanvas } from "@/features/canvas/domain/raw/raw-canvas";

/** カードを裏返す。count が 2 以上なら、重ねたカードをまとめて裏返す。 */
export function flipCard(raw: RawCanvas, id: CanvasObjectId): CanvasChange {
  const card = raw.objects.find((o) => o.id === id);
  if (card?.kind !== "card") return noChange;
  return {
    ...noChange,
    update: [{ id, kind: "card", side: otherSide(card.side) }],
  };
}
