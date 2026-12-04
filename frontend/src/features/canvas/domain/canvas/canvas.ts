import type { CardId } from "@/domain/value-objects/card-id";
import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { FrameColor } from "@/features/canvas/domain/frame-color";
import { frameLayout, memberPositions, pileSize, type Size } from "@/features/canvas/domain/layout";
import type { Position } from "@/features/canvas/domain/position";
import type {
  RawCanvas,
  RawCanvasObject,
  RawCard,
  RawPile,
} from "@/features/canvas/domain/raw/raw-canvas";
import { compareStackOrder } from "@/features/canvas/domain/raw/stack-order";

// RawCanvas を、規則を守った形に読み替えたもの。描くときと、何をするか判断するときはこちらを見る。
// 上下の順は配列の順で表し、z は持たない。束とカードの関係は、束がカードの配列を持つことで表す。
// 枠と中のものの関係は、枠が中のものの id の配列を持つことで表す。

/** 描くカード。position は描いている位置（束や枠の中のカードも、キャンバスの上の位置）。 */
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

/** 描く枠。中のものは items の側にあり、枠の中に並べた位置を持つ。 */
export type Frame = {
  readonly kind: "frame";
  readonly id: CanvasObjectId;
  readonly name: string;
  readonly color: FrameColor;
  readonly position: Position;
  /** 中のものを並べた大きさ。中のものの数で決まる。 */
  readonly size: Size;
  /** 中の、束に入っていないカードと束の id。並ぶ順。 */
  readonly members: readonly CanvasObjectId[];
  /** 中のカードの枚数。束の中のカードも数える。 */
  readonly cardCount: number;
};

/** 選んだり、消したり、写したりできるもの。 */
export type CanvasObject = CanvasItem | Frame;

/** frames と items は、それぞれ下から上へ描く順。枠は、どのカードと束よりも下に描く。 */
export type Canvas = { readonly frames: readonly Frame[]; readonly items: readonly CanvasItem[] };

/** 束に入っていないカードか、中にカードのある束の、生の値。 */
type Loose = { readonly object: RawCard | RawPile; readonly cards: readonly RawCard[] };

/**
 * Yjs から読んだそのままのキャンバスを、規則を守った形に読み替える。
 * 同時に編集した結果、カードが消えた束を指すことがある。そのカードは束に入っていないとみなす。
 * 消えた枠を指すカードと束も、枠に入っていないとみなす。束の中のカードは、カードの枠を見ず、束の枠に従う。
 * 中のカードがない束は描かない。中のものがない枠は描く。
 */
export function interpretCanvas(raw: RawCanvas): Canvas {
  const idsOf = (kind: RawCanvasObject["kind"]) =>
    new Set(raw.objects.flatMap((o) => (o.kind === kind ? [o.id] : [])));
  const piles = idsOf("pile");
  const frames = idsOf("frame");
  const pileIn = (o: RawCanvasObject) =>
    o.kind === "card" && o.pile !== null && piles.has(o.pile) ? o.pile : null;
  const sorted = raw.objects.toSorted(compareStackOrder);
  const loose = sorted.flatMap((o): Loose[] => {
    switch (o.kind) {
      case "card":
        return pileIn(o) === null ? [{ object: o, cards: [] }] : [];
      case "pile": {
        const cards = sorted.filter((c): c is RawCard => pileIn(c) === o.id);
        return cards.length === 0 ? [] : [{ object: o, cards }];
      }
      case "frame":
        return [];
    }
  });
  const frameOf = ({ object }: Loose) =>
    object.frame !== null && frames.has(object.frame) ? object.frame : null;

  // 枠の中のものは、z の順に枠の中に並べる。生の位置は、枠がなくなったときに描く場所に使う
  const laidOut = sorted.flatMap((o) =>
    o.kind === "frame"
      ? [
          {
            frame: o,
            ...frameLayout(
              loose
                .filter((l) => frameOf(l) === o.id)
                .map((l) => ({ member: l, size: pileSize(cardCount(l)) })),
              o.position,
            ),
          },
        ]
      : [],
  );
  const placed = new Map(
    laidOut.flatMap(({ cells }) =>
      cells.map(({ member, position }) => [member.object.id, position]),
    ),
  );

  return {
    frames: laidOut.map(({ frame, cells, size }) => ({
      kind: "frame",
      id: frame.id,
      name: frame.name,
      color: frame.color,
      position: frame.position,
      size,
      members: cells.map(({ member }) => member.object.id),
      cardCount: cells.reduce((sum, { member }) => sum + cardCount(member), 0),
    })),
    items: loose.map((l) => toItem(l, placed.get(l.object.id) ?? l.object.position)),
  };
}

const cardCount = (l: Loose) => (l.object.kind === "pile" ? l.cards.length : 1);

const toItem = ({ object, cards }: Loose, position: Position): CanvasItem =>
  object.kind === "card"
    ? toCard(object, position)
    : {
        kind: "pile",
        id: object.id,
        position,
        cards: memberPositions(cards, position).map(({ card, position: at }) => toCard(card, at)),
      };

const toCard = (card: RawCard, position: Position): Card => ({
  kind: "card",
  id: card.id,
  cardId: card.cardId,
  position,
});
