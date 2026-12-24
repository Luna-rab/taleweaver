import type { CardPrint } from "@/domain/value-objects/card-print";
import { type CanvasObjectId, newCanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import { interpretCanvas } from "@/features/canvas/domain/canvas/canvas";
import { allObjects } from "@/features/canvas/domain/canvas/queries";
import type { CardCatalog } from "@/features/canvas/domain/catalog-card";
import { alignTopLeft, avoidOverlap } from "@/features/canvas/domain/commands/placement";
import { settle } from "@/features/canvas/domain/commands/settle";
import { DEFAULT_FRAME_SETTINGS } from "@/features/canvas/domain/frame-settings";
import { CARD_HEIGHT, CARD_WIDTH } from "@/features/canvas/domain/layout";
import type { Position } from "@/features/canvas/domain/position";
import { type CanvasChange, noChange } from "@/features/canvas/domain/raw/change";
import type { RawCanvas, RawCanvasObject } from "@/features/canvas/domain/raw/raw-canvas";
import { raise } from "@/features/canvas/domain/raw/stack-order";

// カードと枠を置く操作と、貼り付ける操作。線とテキストを置く操作は drawing.ts にある。

/** カードを、中心が center に来るよう、いちばん上に置く。既存のものとぴったり重なればずらす。 */
export function addCard(
  raw: RawCanvas,
  catalog: CardCatalog,
  { cardId, editionId }: CardPrint,
  center: Position,
  newId: () => CanvasObjectId = newCanvasObjectId,
): CanvasChange {
  return place(raw, catalog, [
    {
      id: newId(),
      kind: "card",
      cardId,
      editionId,
      position: { x: center.x - CARD_WIDTH / 2, y: center.y - CARD_HEIGHT / 2 },
      // 重なり順は place がいちばん上に決め直す
      z: 0,
      count: 1,
      side: "front",
      frame: null,
    },
  ]);
}

/** 空の枠を、左上が at に来るよう置く。 */
export function addFrame(
  raw: RawCanvas,
  catalog: CardCatalog,
  at: Position,
  name: string,
  newId: () => CanvasObjectId = newCanvasObjectId,
): CanvasChange {
  return place(raw, catalog, [
    { ...DEFAULT_FRAME_SETTINGS, name, id: newId(), kind: "frame", position: at, z: 0 },
  ]);
}

/**
 * 貼り付けるものを、いちばん上に置く。at を渡せば全体の左上をそこに合わせ、渡さなければコピーした元の位置に置く。
 * どちらも、既存のものとぴったり重なればずらす。id は呼ぶ側が振る。貼り付けたものを、届く前に選ぶため。
 */
export function paste(
  raw: RawCanvas,
  catalog: CardCatalog,
  objects: readonly RawCanvasObject[],
  at: Position | null,
): CanvasChange {
  return place(raw, catalog, at === null ? objects : alignTopLeft(objects, at));
}

/** 新しいオブジェクトを、既存のものとぴったり重なればずらして、いちばん上に置く。 */
function place(
  raw: RawCanvas,
  catalog: CardCatalog,
  objects: readonly RawCanvasObject[],
): CanvasChange {
  const placed = avoidOverlap(objects, allObjects(interpretCanvas(raw, catalog)));
  return settle(raw, catalog, { ...noChange, add: raise(placed, raw.objects) });
}
