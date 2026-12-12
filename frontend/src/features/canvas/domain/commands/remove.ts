import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import { interpretCanvas } from "@/features/canvas/domain/canvas/canvas";
import { frameById, frameMembers, pileById } from "@/features/canvas/domain/canvas/queries";
import type { CardCatalog } from "@/features/canvas/domain/catalog-card";
import { tidy } from "@/features/canvas/domain/commands/shared";
import { type CanvasChange, noChange } from "@/features/canvas/domain/raw/change";
import type { RawCanvas } from "@/features/canvas/domain/raw/raw-canvas";

/**
 * オブジェクトを消す。束を消すと、中のカードも消える。
 * 枠を消しても中のものは消さず、描いていた位置のまま枠の外に出す。
 */
export function remove(
  raw: RawCanvas,
  catalog: CardCatalog,
  ids: readonly CanvasObjectId[],
): CanvasChange {
  const canvas = interpretCanvas(raw, catalog);
  return tidy(raw, catalog, {
    ...noChange,
    update: ids.flatMap((id) => {
      const frame = frameById(canvas, id);
      return frame === undefined
        ? []
        : frameMembers(canvas, frame).map((i) => ({
            id: i.id,
            kind: i.kind,
            position: i.position,
            frame: null,
          }));
    }),
    remove: ids.flatMap((id) => [id, ...(pileById(canvas, id)?.cards ?? []).map((c) => c.id)]),
  });
}
