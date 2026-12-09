import type { CardId } from "@/domain/value-objects/card-id";
import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { FrameSettings } from "@/features/canvas/domain/frame-settings";
import type { InkColor } from "@/features/canvas/domain/ink";
import type { Position } from "@/features/canvas/domain/position";
import type { TextSettings } from "@/features/canvas/domain/text-settings";

// Yjs のドキュメントに持つそのままの形。読んだ値と、これから書く値の両方に使う。
// 他人の変更と合わせた結果なので、規則を破っていることがある（消えた束を指すカードなど）。
// 描くときと判断するときは、domain/canvas/canvas.ts の interpretCanvas で読み替えた Canvas を見る。

/** どの種類のオブジェクトも持つもの。position はオブジェクトの左上の位置。 */
type RawObjectBase<K extends string> = {
  readonly id: CanvasObjectId;
  readonly kind: K;
  readonly position: Position;
  /**
   * 重なり順。大きいほど上に描く。上下を比べるためだけの値で、間が空いていてもよい。
   * 束の中のカードでは、束の中の順に使う。大きいほど束の上にあり、全体を見せる。
   */
  readonly z: number;
};

/**
 * 置いたカード 1 枚。
 * 束に入っている間は束の中の決まった位置に描き、position は束が消えたのにカードが残ったときに描く場所に使う。
 */
export type RawCard = RawObjectBase<"card"> & {
  readonly cardId: CardId;
  /** 入っている束。束がなくなっていれば、束に入っていないとみなす。 */
  readonly pile: CanvasObjectId | null;
  /** 入っている枠。束に入っている間は見ず、束の枠に従う。 */
  readonly frame: CanvasObjectId | null;
};

/**
 * カードを重ねてまとめた束。中のカードの一覧は持たず、カードの側が pile で束を指す。
 * 2 人が同時に出し入れしても、カードが増えたり消えたりしないため（frontend/docs/board.md）。
 */
export type RawPile = RawObjectBase<"pile"> & {
  /** 入っている枠。枠がなくなっていれば、枠に入っていないとみなす。 */
  readonly frame: CanvasObjectId | null;
};

/**
 * カードと束をまとめて並べる枠。中のものの一覧は持たず、中のものの側が frame で枠を指す。
 * 中のものの位置と枠の大きさは持たず、読み替えるときに中のものから決める。
 * 枠の中の並ぶ順は、中のものの z で決める。
 */
export type RawFrame = RawObjectBase<"frame"> & FrameSettings;

/**
 * 線の点。position からのずれ（x, y）と、ペンなら押した強さ（0〜1）。マウスで描いた線は強さを持たず、
 * 描くときに速さから太さを決める。
 */
export type StrokePoint = readonly [number, number] | readonly [number, number, number];

/**
 * ペンで描いた線 1 本。点の列は描いた後に変えないので、1 つの欄にまとめて持つ。
 * position は線を囲む四角の左上で、点はそこからのずれ。囲む四角の大きさは持たず、点から決める。
 */
export type RawStroke = RawObjectBase<"stroke"> & {
  readonly points: readonly StrokePoint[];
  readonly ink: InkColor;
  /** 線の太さ（キャンバスの上の px）。押した強さで、これを上限に細くなる。 */
  readonly width: number;
};

/** 置いたテキスト。position は左上。 */
export type RawText = RawObjectBase<"text"> & TextSettings;

/** キャンバスに置くもの。種類は kind で見分ける。 */
export type RawCanvasObject = RawCard | RawPile | RawFrame | RawStroke | RawText;

type WithoutId<O> = O extends unknown ? Omit<O, "id"> : never;

/** id を除いた中身。Yjs のドキュメントで id を鍵にして持つ中身。 */
export type RawObjectFields = WithoutId<RawCanvasObject>;

/** Yjs のドキュメントに持つ、ボードの中身。ボードの名前などは backend が持つ。 */
export type RawCanvas = { readonly objects: readonly RawCanvasObject[] };
