import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import { interpretCanvas } from "@/features/canvas/domain/canvas/canvas";
import { pileById } from "@/features/canvas/domain/canvas/queries";
import { tidy } from "@/features/canvas/domain/commands/shared";
import { type CanvasChange, noChange } from "@/features/canvas/domain/raw/change";
import type { RawCanvas } from "@/features/canvas/domain/raw/raw-canvas";

/** オブジェクトを消す。束を消すと、中のカードも消える。 */
export function remove(raw: RawCanvas, ids: readonly CanvasObjectId[]): CanvasChange {
  const canvas = interpretCanvas(raw);
  return tidy(raw, {
    ...noChange,
    remove: ids.flatMap((id) => [id, ...(pileById(canvas, id)?.cards ?? []).map((c) => c.id)]),
  });
}
