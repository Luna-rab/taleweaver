import type { CardPrint } from "@/domain/value-objects/card-print";
import type { CardSide } from "@/domain/value-objects/card-side";
import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import { compareCards } from "@/features/canvas/domain/card-order";
import type { CardCatalog } from "@/features/canvas/domain/catalog-card";
import {
  type FrameSettings,
  type FrameSort,
  frameSettingsOf,
} from "@/features/canvas/domain/frame-settings";
import type { InkColor } from "@/features/canvas/domain/ink";
import { frameLayout, type Size } from "@/features/canvas/domain/layout";
import type { Position } from "@/features/canvas/domain/position";
import type { RawCanvas, RawCard, StrokePoint } from "@/features/canvas/domain/raw/raw-canvas";
import { compareStackOrder } from "@/features/canvas/domain/raw/stack-order";
import { strokeSize } from "@/features/canvas/domain/stroke";
import type { TextSettings } from "@/features/canvas/domain/text-settings";

// RawCanvas を、規則を守った形に読み替えたもの。描くときと、何をするか判断するときはこちらを見る。
// 上下の順は配列の順で表し、z は持たない。枠と中のカードの関係は、枠が中のカードの id の配列を持つことで表す。

/**
 * 描くカード。position は描いている位置（枠の中のカードも、キャンバスの上の位置）。
 * カードの名前や画像は持たない。backend が返すカード（infrastructure/http/catalog.ts の Card）を cardId で読む。
 */
export type PlacedCard = CardPrint & {
  readonly kind: "card";
  readonly id: CanvasObjectId;
  readonly count: number;
  readonly side: CardSide;
  readonly position: Position;
};

/** 描く枠。中のカードは cards の側にあり、枠の中に並べた位置を持つ。 */
export type Frame = FrameSettings & {
  readonly kind: "frame";
  readonly id: CanvasObjectId;
  readonly position: Position;
  /** 中のカードを並べた大きさ。中のカードの数で決まる。 */
  readonly size: Size;
  /** 中のカードの id。並ぶ順。 */
  readonly members: readonly CanvasObjectId[];
  /** 中のカードの枚数（count）の合計。 */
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

/** ペンの線か、テキスト。カードの上に書き込むもので、枠には入らない。 */
export type Drawing = Stroke | Text;

/** 選んだり、消したり、写したりできるもの。 */
export type CanvasObject = PlacedCard | Frame | Drawing;

/**
 * frames・cards・drawings は、それぞれ下から上へ描く順。枠はどのカードよりも下に、線とテキストはどのカードよりも
 * 上に描く。カードの上に書き込んだものが、後からカードを動かしても隠れないようにするため。
 */
export type Canvas = {
  readonly frames: readonly Frame[];
  readonly cards: readonly PlacedCard[];
  readonly drawings: readonly Drawing[];
};

/**
 * Yjs から読んだそのままのキャンバスを、規則を守った形に読み替える。
 * 同時に編集した結果、カードが消えた枠を指すことがある。そのカードは枠に入っていないとみなす。
 * catalog は、枠の中のカードを並べるのに使う。
 */
export function interpretCanvas(raw: RawCanvas, catalog: CardCatalog): Canvas {
  const sorted = raw.objects.toSorted(compareStackOrder);
  const cards = sorted.filter((o) => o.kind === "card");

  // 枠の中のカードは、枠の並び順で枠の中に並べる。生の位置は、枠がなくなったときに描く場所に使う
  const laidOut = sorted
    .filter((o) => o.kind === "frame")
    .map((frame) => {
      const members = cards.filter((c) => c.frame === frame.id);
      return {
        frame,
        ...frameLayout(ordered(members, frame.sort, catalog), frame.position, frame.columns),
      };
    });
  const placed = new Map(
    laidOut.flatMap(({ cells }) => cells.map(({ member, position }) => [member.id, position])),
  );

  return {
    frames: laidOut.map(({ frame, cells, size }) => ({
      ...frameSettingsOf(frame),
      kind: "frame",
      id: frame.id,
      position: frame.position,
      size,
      members: cells.map(({ member }) => member.id),
      cardCount: cells.reduce((sum, { member }) => sum + member.count, 0),
    })),
    cards: cards.map(({ kind, id, cardId, editionId, count, side, position }) => ({
      kind,
      id,
      cardId,
      editionId,
      count,
      side,
      position: placed.get(id) ?? position,
    })),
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

/**
 * 枠の中のカード（z の順）を、枠の並び順に並べ替える。auto では、順が同じカードは z の順を保つ。
 * カタログにないカードは比べる情報がないので、トークンよりも後ろに z の順で並べる。
 */
function ordered(
  members: readonly RawCard[],
  sort: FrameSort,
  catalog: CardCatalog,
): readonly RawCard[] {
  if (sort === "custom") return members;
  return members
    .map((card) => ({ card, info: catalog.get(card.cardId) }))
    .toSorted(({ info: x }, { info: y }) =>
      x === undefined || y === undefined
        ? Number(x === undefined) - Number(y === undefined)
        : compareCards(x, y),
    )
    .map(({ card }) => card);
}
