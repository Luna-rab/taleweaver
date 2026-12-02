import type { CardId } from "@/domain/value-objects/card-id";
import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import { memberPositions } from "@/features/canvas/domain/layout";
import type { Position } from "@/features/canvas/domain/position";
import type { RawCanvas, RawCanvasObject, RawCard } from "@/features/canvas/domain/raw/raw-canvas";
import { compareStackOrder } from "@/features/canvas/domain/raw/stack-order";

// RawCanvas を、規則を守った形に読み替えたもの。描くときと、何をするか判断するときはこちらを見る。
// 上下の順は配列の順で表し、z は持たない。束とカードの関係は、束がカードの配列を持つことで表す。

/** 描くカード。position は描いている位置（束の中のカードも、キャンバスの上の位置）。 */
export type Card = {
  readonly kind: "card";
  readonly id: CanvasObjectId;
  readonly cardId: CardId;
  readonly position: Position;
};

/** 描く束。cards は下から上へ描く順で、1 枚以上入っている。 */
export type Pile = {
  readonly kind: "pile";
  readonly id: CanvasObjectId;
  readonly position: Position;
  readonly cards: readonly Card[];
};

/** 束に入っていないカードか、束。 */
export type CanvasItem = Card | Pile;

/** items は下から上へ描く順。 */
export type Canvas = { readonly items: readonly CanvasItem[] };

/**
 * Yjs から読んだそのままのキャンバスを、規則を守った形に読み替える。
 * 同時に編集した結果、カードが消えた束を指すことがある。そのカードは束に入っていないとみなす。
 * 中のカードがない束は描かない。
 */
export function interpretCanvas(raw: RawCanvas): Canvas {
  const piles = new Set(raw.objects.flatMap((o) => (o.kind === "pile" ? [o.id] : [])));
  const pileIn = (o: RawCanvasObject) =>
    o.kind === "card" && o.pile !== null && piles.has(o.pile) ? o.pile : null;
  const sorted = raw.objects.toSorted(compareStackOrder);
  const membersOf = (pile: CanvasObjectId) =>
    sorted.filter((o): o is RawCard => pileIn(o) === pile);
  return {
    items: sorted.flatMap((o): CanvasItem[] => {
      if (o.kind === "card") return pileIn(o) === null ? [toCard(o, o.position)] : [];
      const members = membersOf(o.id);
      if (members.length === 0) return [];
      return [
        {
          kind: "pile",
          id: o.id,
          position: o.position,
          cards: memberPositions(members, o.position).map(({ card, position }) =>
            toCard(card, position),
          ),
        },
      ];
    }),
  };
}

const toCard = (card: RawCard, position: Position): Card => ({
  kind: "card",
  id: card.id,
  cardId: card.cardId,
  position,
});
