import { type CanvasObjectId, newCanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { Canvas, CanvasItem, CanvasObject } from "@/features/canvas/domain/canvas/canvas";
import {
  frameContaining,
  frameMembers,
  pileContaining,
  stackOrder,
} from "@/features/canvas/domain/canvas/queries";
import { frameSettingsOf } from "@/features/canvas/domain/frame-settings";
import type { RawCanvasObject } from "@/features/canvas/domain/raw/raw-canvas";

/**
 * コピーするものを、クリップボードに書く生の形にする。束や枠をコピーすると、中のものも一緒に写す。
 * 束や枠の中から 1 つだけ写したものは、束や枠に入れずに描いていた位置に置く。
 * z は描く順の番号にし、貼り付けたときに今の上下と、枠の中の並ぶ順を保つ。
 */
export function copyOf(canvas: Canvas, objects: readonly CanvasObject[]): RawCanvasObject[] {
  const ids = new Set(objects.map((o) => o.id));
  const order = new Map(stackOrder(canvas).map((i, index) => [i.id, index]));
  const z = (id: CanvasObjectId) => order.get(id) ?? 0;
  const itemOf = (item: CanvasItem, frame: CanvasObjectId | null): RawCanvasObject[] =>
    item.kind === "pile"
      ? [
          { id: item.id, kind: "pile", position: item.position, z: z(item.id), frame },
          ...item.cards.map((c) => ({ ...c, z: z(c.id), pile: item.id, frame })),
        ]
      : [{ ...item, z: z(item.id), pile: null, frame }];
  const insideCopied = (id: CanvasObjectId) =>
    [pileContaining(canvas, id), frameContaining(canvas, id)].some(
      (container) => container !== undefined && ids.has(container.id),
    );
  return objects.flatMap((o): RawCanvasObject[] => {
    switch (o.kind) {
      case "frame":
        return [
          { ...frameSettingsOf(o), id: o.id, kind: "frame", position: o.position, z: 0 },
          ...frameMembers(canvas, o).flatMap((i) => itemOf(i, o.id)),
        ];
      case "stroke": {
        const { size: _size, ...stroke } = o;
        return [{ ...stroke, z: z(o.id) }];
      }
      case "text":
        return [{ ...o, z: z(o.id) }];
      default:
        return insideCopied(o.id) ? [] : itemOf(o, null);
    }
  });
}

/** 貼り付けるオブジェクトに新しい id を振る。束や枠と中のものの関係は、新しい id で保つ。 */
export function withNewIds(
  objects: readonly RawCanvasObject[],
  newId: () => CanvasObjectId = newCanvasObjectId,
): RawCanvasObject[] {
  const ids = new Map(objects.map((o) => [o.id, newId()]));
  const renamed = (id: CanvasObjectId) => ids.get(id) ?? id;
  // 一緒に写していない束や枠を指していたら、入っていないことにする
  const within = (id: CanvasObjectId | null) => (id !== null && ids.has(id) ? renamed(id) : null);
  return objects.map((o) => {
    switch (o.kind) {
      case "frame":
      case "stroke":
      case "text":
        return { ...o, id: renamed(o.id) };
      case "pile":
        return { ...o, id: renamed(o.id), frame: within(o.frame) };
      case "card":
        return { ...o, id: renamed(o.id), pile: within(o.pile), frame: within(o.frame) };
    }
  });
}
