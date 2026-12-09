import type { CardId } from "@/domain/value-objects/card-id";
import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { CardCatalog } from "@/features/canvas/domain/catalog-card";
import { type FrameSettings, frameSettingsOf } from "@/features/canvas/domain/frame-settings";
import type { FrameSort } from "@/features/canvas/domain/frame-sort";
import type { InkColor } from "@/features/canvas/domain/ink";
import { frameLayout, memberPositions, pileSize, type Size } from "@/features/canvas/domain/layout";
import type { Position } from "@/features/canvas/domain/position";
import type {
  RawCanvas,
  RawCanvasObject,
  RawCard,
  RawPile,
  StrokePoint,
} from "@/features/canvas/domain/raw/raw-canvas";
import { compareStackOrder } from "@/features/canvas/domain/raw/stack-order";
import { strokeSize } from "@/features/canvas/domain/stroke";
import type { TextSettings } from "@/features/canvas/domain/text-settings";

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
export type Frame = FrameSettings & {
  readonly kind: "frame";
  readonly id: CanvasObjectId;
  readonly position: Position;
  /** 中のものを並べた大きさ。中のものの数で決まる。 */
  readonly size: Size;
  /** 中の、束に入っていないカードと束の id。並ぶ順。 */
  readonly members: readonly CanvasObjectId[];
  /** 中のカードの枚数。束の中のカードも数える。 */
  readonly cardCount: number;
};

/** 描く線。position は囲む四角の左上で、points はそこからのずれ。 */
export type Stroke = {
  readonly kind: "stroke";
  readonly id: CanvasObjectId;
  readonly position: Position;
  readonly points: readonly StrokePoint[];
  readonly ink: InkColor;
  readonly width: number;
  /** 囲む四角の大きさ。点から決める。 */
  readonly size: Size;
};

/** 描くテキスト。 */
export type Text = TextSettings & {
  readonly kind: "text";
  readonly id: CanvasObjectId;
  readonly position: Position;
};

/** ペンの線か、テキスト。カードの上に書き込むもので、枠や束には入らない。 */
export type Drawing = Stroke | Text;

/** 選んだり、消したり、写したりできるもの。 */
export type CanvasObject = CanvasItem | Frame | Drawing;

/**
 * frames・items・drawings は、それぞれ下から上へ描く順。枠はどのカードと束よりも下に、線とテキストはどのカードと束
 * よりも上に描く。カードの上に書き込んだものが、後からカードを動かしても隠れないようにするため。
 */
export type Canvas = {
  readonly frames: readonly Frame[];
  readonly items: readonly CanvasItem[];
  readonly drawings: readonly Drawing[];
};

/** 束に入っていないカードか、中にカードのある束の、生の値。 */
type Loose = { readonly object: RawCard | RawPile; readonly cards: readonly RawCard[] };

/**
 * Yjs から読んだそのままのキャンバスを、規則を守った形に読み替える。
 * 同時に編集した結果、カードが消えた束を指すことがある。そのカードは束に入っていないとみなす。
 * 消えた枠を指すカードと束も、枠に入っていないとみなす。束の中のカードは、カードの枠を見ず、束の枠に従う。
 * 中のカードがない束は描かない。中のものがない枠は描く。
 * catalog は、枠の中のものを並べるのに使う。
 */
export function interpretCanvas(raw: RawCanvas, catalog: CardCatalog): Canvas {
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
      case "stroke":
      case "text":
        return [];
    }
  });
  const frameOf = ({ object }: Loose) =>
    object.frame !== null && frames.has(object.frame) ? object.frame : null;

  // 枠の中のものは、枠の並び順で枠の中に並べる。生の位置は、枠がなくなったときに描く場所に使う
  const laidOut = sorted.flatMap((o) =>
    o.kind === "frame"
      ? [
          {
            frame: o,
            ...frameLayout(
              ordered(
                loose.filter((l) => frameOf(l) === o.id),
                o.sort,
                catalog,
              ).map((l) => ({ member: l, size: pileSize(cardCount(l)) })),
              o.position,
              o.columns,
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
      ...frameSettingsOf(frame),
      kind: "frame",
      id: frame.id,
      position: frame.position,
      size,
      members: cells.map(({ member }) => member.object.id),
      cardCount: cells.reduce((sum, { member }) => sum + cardCount(member), 0),
    })),
    items: loose.map((l) => toItem(l, placed.get(l.object.id) ?? l.object.position)),
    // 線とテキストは z を持たず、配列の順で上下を表す
    drawings: sorted.flatMap((o): Drawing[] => {
      switch (o.kind) {
        case "stroke": {
          const { z: _z, ...stroke } = o;
          return [{ ...stroke, size: strokeSize(o.points, o.width) }];
        }
        case "text": {
          const { z: _z, ...text } = o;
          return [text];
        }
        default:
          return [];
      }
    }),
  };
}

const cardCount = (l: Loose) => (l.object.kind === "pile" ? l.cards.length : 1);

/**
 * 枠の中のもの（z の順）を、枠の並び順に並べ替える。名前順では、束は中のカードの名前で並べ（束には同じカード
 * だけが入る）、名前が同じものは z の順を保つ。カタログにないカードは名前がないので、末尾に z の順で並べる。
 */
function ordered(
  members: readonly Loose[],
  sort: FrameSort,
  catalog: CardCatalog,
): readonly Loose[] {
  if (sort === "custom") return members;
  return members
    .map((l) => ({
      l,
      name: catalog.get((l.object.kind === "card" ? l.object : l.cards[0]).cardId)?.name,
    }))
    .toSorted(({ name: x }, { name: y }) =>
      x === undefined || y === undefined
        ? Number(x === undefined) - Number(y === undefined)
        : byName.compare(x, y),
    )
    .map(({ l }) => l);
}

// 比べるたびに作らないよう、1 つを使い回す
const byName = new Intl.Collator();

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
