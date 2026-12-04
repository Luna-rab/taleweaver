import type { CardId } from "@/domain/value-objects/card-id";
import { type CanvasObjectId, newCanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import { interpretCanvas } from "@/features/canvas/domain/canvas/canvas";
import {
  drawOrder,
  frameById,
  frameContaining,
  pileById,
} from "@/features/canvas/domain/canvas/queries";
import type { Move } from "@/features/canvas/domain/commands/move";
import { alignTopLeft, avoidOverlap } from "@/features/canvas/domain/commands/placement";
import { raiseAsDrawn, tidy } from "@/features/canvas/domain/commands/shared";
import { DEFAULT_FRAME_COLOR, type FrameColor } from "@/features/canvas/domain/frame-color";
import { CARD_HEIGHT, CARD_WIDTH, memberPositions } from "@/features/canvas/domain/layout";
import type { Position } from "@/features/canvas/domain/position";
import { type CanvasChange, noChange, type ObjectPatch } from "@/features/canvas/domain/raw/change";
import type { RawCanvas, RawCanvasObject } from "@/features/canvas/domain/raw/raw-canvas";
import { raise } from "@/features/canvas/domain/raw/stack-order";

/** 新しく作った枠の名前。 */
const NEW_FRAME_NAME = "枠";

/** カードを、中心が center に来るよう、いちばん上に置く。既存のものとぴったり重なればずらす。 */
export function addCard(
  raw: RawCanvas,
  cardId: CardId,
  center: Position,
  newId: () => CanvasObjectId = newCanvasObjectId,
): CanvasChange {
  return place(raw, [
    {
      id: newId(),
      kind: "card",
      cardId,
      position: { x: center.x - CARD_WIDTH / 2, y: center.y - CARD_HEIGHT / 2 },
      // 重なり順は place がいちばん上に決め直す
      z: 0,
      pile: null,
      frame: null,
    },
  ]);
}

/** 空の枠を、左上が at に来るよう置く。 */
export function addFrame(
  raw: RawCanvas,
  at: Position,
  newId: () => CanvasObjectId = newCanvasObjectId,
): CanvasChange {
  return place(raw, [
    {
      id: newId(),
      kind: "frame",
      position: at,
      z: 0,
      name: NEW_FRAME_NAME,
      color: DEFAULT_FRAME_COLOR,
    },
  ]);
}

/** 枠の名前を変える。空白だけの名前にはしない。 */
export function renameFrame(id: CanvasObjectId, name: string): CanvasChange {
  const trimmed = name.trim();
  return trimmed === "" ? noChange : { ...noChange, update: [{ id, name: trimmed }] };
}

/** 枠の色を変える。 */
export function recolorFrame(id: CanvasObjectId, color: FrameColor): CanvasChange {
  return { ...noChange, update: [{ id, color }] };
}

/**
 * 貼り付けるものを、いちばん上に置く。at を渡せば全体の左上をそこに合わせ、渡さなければコピーした元の位置に置く。
 * どちらも、既存のものとぴったり重なればずらす。id は呼ぶ側が振る。貼り付けたものを、届く前に選ぶため。
 */
export function paste(
  raw: RawCanvas,
  objects: readonly RawCanvasObject[],
  at: Position | null,
): CanvasChange {
  return place(raw, at === null ? objects : alignTopLeft(objects, at));
}

/** 新しいオブジェクトを、既存のものとぴったり重なればずらして、いちばん上に置く。 */
function place(raw: RawCanvas, objects: readonly RawCanvasObject[]): CanvasChange {
  const canvas = interpretCanvas(raw);
  const placed = avoidOverlap(objects, [...canvas.frames, ...drawOrder(canvas)]);
  return tidy(raw, { ...noChange, add: raise(placed, raw.objects) });
}

/**
 * オブジェクトを動かし、いちばん上に重ねる。束の中のカードを動かすと束から出て、枠の中のものを動かすと枠から出る。
 * 束を動かすと、中のカードの position も描いている位置に書き直す。束が消えたのにカードが残ったときに、
 * 束のあった場所に描くため。
 * 枠を動かすと、中のものも一緒に動く。動かした枠の中のものが moves に入っていても、枠から出さない。
 */
export function move(raw: RawCanvas, moves: readonly Move[]): CanvasChange {
  const canvas = interpretCanvas(raw);
  const frames = new Set(
    moves.flatMap((m) => (frameById(canvas, m.id) === undefined ? [] : [m.id])),
  );
  const own = moves.filter((m) => {
    const frame = frameContaining(canvas, m.id);
    return frame === undefined || !frames.has(frame.id);
  });
  const moved = raiseAsDrawn(raw, own);
  return tidy(raw, {
    ...noChange,
    update: moved.flatMap(({ id, to, z }): ObjectPatch[] => {
      if (frames.has(id)) return [{ id, position: to, z }];
      const pile = pileById(canvas, id);
      return pile === undefined
        ? [{ id, position: to, z, pile: null, frame: null }]
        : [
            { id, position: to, z, frame: null },
            ...memberPositions(pile.cards, to).map(({ card, position }) => ({
              id: card.id,
              position,
            })),
          ];
    }),
  });
}
