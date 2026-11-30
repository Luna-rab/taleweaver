import type * as Y from "yjs";
import { z } from "zod";

import type { Canvas, Placement } from "@/features/canvas/canvas";

// ドキュメントに持つ形と、形を変えるときの注意は frontend/docs/board.md にある。
const PLACEMENTS = "placements";
const placementValue = z.object({ cardId: z.string(), x: z.number(), y: z.number() });
type PlacementValue = z.infer<typeof placementValue>;

const placements = (doc: Y.Doc) => doc.getMap<unknown>(PLACEMENTS);

/** ドキュメントからキャンバスを読む。他人のクライアントが書いた値なので確かめ、形が合わない値は置いていないとみなす。 */
export function readCanvas(doc: Y.Doc): Canvas {
  return {
    placements: [...placements(doc).entries()].flatMap(([id, value]) => {
      const parsed = placementValue.safeParse(value);
      if (!parsed.success) return [];
      const { cardId, x, y } = parsed.data;
      return [{ id, cardId, position: { x, y } }];
    }),
  };
}

/** 置いたものを書く。同じ id があれば置き換える。まとめて 1 つの変更として他人に送る。 */
export function writePlacements(doc: Y.Doc, items: readonly Placement[]): void {
  doc.transact(() => {
    items.forEach(({ id, cardId, position }) =>
      placements(doc).set(id, { cardId, ...position } satisfies PlacementValue),
    );
  });
}
