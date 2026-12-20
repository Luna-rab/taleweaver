import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import { type CanvasChange, noChange } from "@/features/canvas/domain/raw/change";
import type { RawCanvas } from "@/features/canvas/domain/raw/raw-canvas";

/** カードの枚数を 1 増やすか減らす。1 枚のカードは減らさない（消すときは消す操作を使う）。 */
export function changeCount(raw: RawCanvas, id: CanvasObjectId, by: 1 | -1): CanvasChange {
  const card = raw.objects.find((o) => o.id === id);
  if (card?.kind !== "card" || card.count + by < 1) return noChange;
  return { ...noChange, update: [{ id, kind: "card", count: card.count + by }] };
}
