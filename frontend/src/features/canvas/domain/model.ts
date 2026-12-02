import type { CardId } from "@/domain/value-objects/card-id";
import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";

export type Position = { readonly x: number; readonly y: number };

/** どの種類のオブジェクトも持つもの。position はオブジェクトの左上の位置。 */
type ObjectBase<K extends string> = {
  readonly id: CanvasObjectId;
  readonly kind: K;
  readonly position: Position;
  /** 重なり順。大きいほど上に描く。上下を比べるためだけの値で、間が空いていてもよい。 */
  readonly z: number;
};

/** 置いたカード 1 枚。 */
export type CardObject = ObjectBase<"card"> & { readonly cardId: CardId };

/** キャンバスの上に描くもの。種類は kind で見分ける。枠などの種類は、ここに足す。 */
export type CanvasObject = CardObject;

/** id を振る前のオブジェクト。貼り付けるもの、Yjs のドキュメントで id を鍵にして持つ中身。 */
export type ObjectFields = Omit<CanvasObject, "id">;

/** ボードの中身。ボードの名前などは backend が持ち、中身は collab の Yjs のドキュメントが持つ。 */
export type Canvas = { readonly objects: readonly CanvasObject[] };
