import type { CardId } from "@/domain/value-objects/card-id";
import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import type { FrameColor } from "@/features/canvas/domain/frame-color";
import type { Position } from "@/features/canvas/domain/position";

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
export type RawFrame = RawObjectBase<"frame"> & {
  readonly name: string;
  readonly color: FrameColor;
};

/** キャンバスに置くもの。種類は kind で見分ける。 */
export type RawCanvasObject = RawCard | RawPile | RawFrame;

type WithoutId<O> = O extends unknown ? Omit<O, "id"> : never;

/** id を除いた中身。Yjs のドキュメントで id を鍵にして持つ中身。 */
export type RawObjectFields = WithoutId<RawCanvasObject>;

/** ボードの中身。ボードの名前などは backend が持ち、中身は collab の Yjs のドキュメントが持つ。 */
export type RawCanvas = { readonly objects: readonly RawCanvasObject[] };
