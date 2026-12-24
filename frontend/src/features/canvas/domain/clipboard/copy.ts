import { type CanvasObjectId, newCanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { Canvas, CanvasObject, PlacedCard } from "@/features/canvas/domain/canvas/canvas";
import { allObjects, frameContaining, frameMembers } from "@/features/canvas/domain/canvas/queries";
import { frameSettingsOf } from "@/features/canvas/domain/frame-settings";
import type { RawCanvasObject, RawCard } from "@/features/canvas/domain/raw/raw-canvas";

/**
 * コピーするものを、クリップボードに書く生の形にする。枠をコピーすると、中のカードも一緒に写す。
 * 枠の中から選んで写したカードは、枠に入れずに描いていた位置に置く。
 * z は描く順の番号にし、貼り付けたときに今の上下と、枠の中の並ぶ順を保つ。
 */
export function copyOf(canvas: Canvas, objects: readonly CanvasObject[]): RawCanvasObject[] {
  const ids = new Set(objects.map((o) => o.id));
  const order = new Map(allObjects(canvas).map((o, index) => [o.id, index]));
  const z = (id: CanvasObjectId) => order.get(id) ?? 0;
  const cardIn = (card: PlacedCard, frame: CanvasObjectId | null): RawCard => ({
    ...card,
    z: z(card.id),
    frame,
  });
  return objects.flatMap((o): RawCanvasObject[] => {
    switch (o.kind) {
      case "frame":
        return [
          { ...frameSettingsOf(o), id: o.id, kind: "frame", position: o.position, z: 0 },
          ...frameMembers(canvas, o).map((c) => cardIn(c, o.id)),
        ];
      case "stroke": {
        const { size: _size, ...stroke } = o;
        return [{ ...stroke, z: z(o.id) }];
      }
      case "text":
        return [{ ...o, z: z(o.id) }];
      case "card": {
        // 入っている枠も一緒に写すなら、枠の側で写す
        const frame = frameContaining(canvas, o.id);
        return frame !== undefined && ids.has(frame.id) ? [] : [cardIn(o, null)];
      }
    }
  });
}

/** 貼り付けるオブジェクトに新しい id を振る。枠と中のカードの関係は、新しい id で保つ。 */
export function withNewIds(
  objects: readonly RawCanvasObject[],
  newId: () => CanvasObjectId = newCanvasObjectId,
): RawCanvasObject[] {
  const ids = new Map(objects.map((o) => [o.id, newId()]));
  const renamed = (id: CanvasObjectId) => ids.get(id) ?? id;
  return objects.map((o) =>
    o.kind === "card"
      ? {
          ...o,
          id: renamed(o.id),
          // 一緒に写していない枠を指していたら、入っていないことにする
          frame: o.frame === null ? null : (ids.get(o.frame) ?? null),
        }
      : { ...o, id: renamed(o.id) },
  );
}
