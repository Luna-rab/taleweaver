import { type CanvasObjectId, newCanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { Canvas, CanvasItem } from "@/features/canvas/domain/canvas/canvas";
import { drawOrder, pileContaining } from "@/features/canvas/domain/canvas/queries";
import type { RawCanvasObject } from "@/features/canvas/domain/raw/raw-canvas";

/**
 * コピーするものを、クリップボードに書く生の形にする。束をコピーすると、中のカードも一緒に写す。
 * 束の中から 1 枚だけ写したカードは、束に入れずに描いていた位置に置く。
 * z は描く順の番号にし、貼り付けたときに今の上下を保つ。
 */
export function copyOf(canvas: Canvas, items: readonly CanvasItem[]): RawCanvasObject[] {
  const ids = new Set(items.map((i) => i.id));
  const order = new Map(drawOrder(canvas).map((i, index) => [i.id, index]));
  const z = (id: CanvasObjectId) => order.get(id) ?? 0;
  return items.flatMap((i): RawCanvasObject[] => {
    switch (i.kind) {
      case "pile":
        return [
          { id: i.id, kind: "pile", position: i.position, z: z(i.id) },
          ...i.cards.map((c) => ({ ...c, z: z(c.id), pile: i.id })),
        ];
      case "card": {
        const pile = pileContaining(canvas, i.id);
        if (pile !== undefined && ids.has(pile.id)) return [];
        return [{ ...i, z: z(i.id), pile: null }];
      }
    }
  });
}

/** 貼り付けるオブジェクトに新しい id を振る。束とその中のカードの関係は、新しい id で保つ。 */
export function withNewIds(
  objects: readonly RawCanvasObject[],
  newId: () => CanvasObjectId = newCanvasObjectId,
): RawCanvasObject[] {
  const ids = new Map(objects.map((o) => [o.id, newId()]));
  const renamed = (id: CanvasObjectId) => ids.get(id) ?? id;
  return objects.map((o) => {
    switch (o.kind) {
      case "pile":
        return { ...o, id: renamed(o.id) };
      case "card":
        return {
          ...o,
          id: renamed(o.id),
          pile: o.pile !== null && ids.has(o.pile) ? renamed(o.pile) : null,
        };
    }
  });
}
