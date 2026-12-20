import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import { interpretCanvas } from "@/features/canvas/domain/canvas/canvas";
import { frameMembers } from "@/features/canvas/domain/canvas/queries";
import type { CardCatalog } from "@/features/canvas/domain/catalog-card";
import { settle } from "@/features/canvas/domain/commands/settle";
import { type CanvasChange, noChange } from "@/features/canvas/domain/raw/change";
import type { RawCanvas } from "@/features/canvas/domain/raw/raw-canvas";

/**
 * オブジェクトを消す。カードは枚数によらず、まるごと消す。
 * 枠を消しても中のカードは消さず、描いていた位置のまま枠の外に出す。
 */
export function remove(
  raw: RawCanvas,
  catalog: CardCatalog,
  ids: readonly CanvasObjectId[],
): CanvasChange {
  const canvas = interpretCanvas(raw, catalog);
  return settle(raw, catalog, {
    ...noChange,
    update: canvas.frames
      .filter((f) => ids.includes(f.id))
      .flatMap((f) => frameMembers(canvas, f))
      .map(({ id, kind, position }) => ({ id, kind, position, frame: null })),
    remove: ids,
  });
}
