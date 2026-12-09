import type { CardId } from "@/domain/value-objects/card-id";
import { type CanvasObjectId, newCanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import { interpretCanvas } from "@/features/canvas/domain/canvas/canvas";
import {
  frameById,
  frameContaining,
  frameMembers,
  pileById,
  stackOrder,
} from "@/features/canvas/domain/canvas/queries";
import type { CardCatalog } from "@/features/canvas/domain/catalog-card";
import type { Move } from "@/features/canvas/domain/commands/move";
import { alignTopLeft, avoidOverlap } from "@/features/canvas/domain/commands/placement";
import { raiseAsDrawn, restack, tidy } from "@/features/canvas/domain/commands/shared";
import type { FrameColor } from "@/features/canvas/domain/frame-color";
import { DEFAULT_FRAME_SETTINGS } from "@/features/canvas/domain/frame-settings";
import type { FrameSort } from "@/features/canvas/domain/frame-sort";
import { CARD_HEIGHT, CARD_WIDTH, memberPositions } from "@/features/canvas/domain/layout";
import type { Position } from "@/features/canvas/domain/position";
import { type CanvasChange, noChange, type ObjectPatch } from "@/features/canvas/domain/raw/change";
import type { RawCanvas, RawCanvasObject } from "@/features/canvas/domain/raw/raw-canvas";
import { raise } from "@/features/canvas/domain/raw/stack-order";

/** カードを、中心が center に来るよう、いちばん上に置く。既存のものとぴったり重なればずらす。 */
export function addCard(
  raw: RawCanvas,
  catalog: CardCatalog,
  cardId: CardId,
  center: Position,
  newId: () => CanvasObjectId = newCanvasObjectId,
): CanvasChange {
  return place(raw, catalog, [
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
  catalog: CardCatalog,
  at: Position,
  newId: () => CanvasObjectId = newCanvasObjectId,
): CanvasChange {
  return place(raw, catalog, [
    { ...DEFAULT_FRAME_SETTINGS, id: newId(), kind: "frame", position: at, z: 0 },
  ]);
}

/** 枠の名前を変える。空白だけの名前にはしない。 */
export function renameFrame(id: CanvasObjectId, name: string): CanvasChange {
  const trimmed = name.trim();
  return trimmed === ""
    ? noChange
    : { ...noChange, update: [{ id, kind: "frame", name: trimmed }] };
}

/** 枠の色を変える。 */
export function recolorFrame(id: CanvasObjectId, color: FrameColor): CanvasChange {
  return { ...noChange, update: [{ id, kind: "frame", color }] };
}

/** 枠の 1 行に並べる数を変える。null なら 1 行に並べる。 */
export function setFrameColumns(
  raw: RawCanvas,
  catalog: CardCatalog,
  id: CanvasObjectId,
  columns: number | null,
): CanvasChange {
  const frame = raw.objects.find((o) => o.id === id);
  // 同じ数を書くと、何も変わらない元に戻す操作が 1 つ増える
  if (frame?.kind !== "frame" || frame.columns === columns) return noChange;
  // 並べ直した位置を、中のものの position にも書く（tidy）
  return tidy(raw, catalog, { ...noChange, update: [{ id, kind: "frame", columns }] });
}

/**
 * 枠の並び順を変える。手で並べた順（custom）に戻すときは、今見えている並びのまま手で並べた順にする。
 * 切り替えた途端に並びが変わらないよう、中のものの z を今の並びの順に書き直す。
 */
export function sortFrame(
  raw: RawCanvas,
  catalog: CardCatalog,
  id: CanvasObjectId,
  sort: FrameSort,
): CanvasChange {
  const canvas = interpretCanvas(raw, catalog);
  const frame = frameById(canvas, id);
  if (frame === undefined || frame.sort === sort) return noChange;
  return tidy(raw, catalog, {
    ...noChange,
    update: [
      { id, kind: "frame", sort },
      ...(sort === "custom"
        ? restack(frameMembers(canvas, frame), raw).map(({ item, z }) => ({
            id: item.id,
            kind: item.kind,
            z,
          }))
        : []),
    ],
  });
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
  const canvas = interpretCanvas(raw, catalog);
  const placed = avoidOverlap(objects, [...canvas.frames, ...stackOrder(canvas)]);
  return tidy(raw, catalog, { ...noChange, add: raise(placed, raw.objects) });
}

/**
 * オブジェクトを動かし、いちばん上に重ねる。束の中のカードを動かすと束から出て、枠の中のものを動かすと枠から出る。
 * 束を動かすと、中のカードの position も描いている位置に書き直す。束が消えたのにカードが残ったときに、
 * 束のあった場所に描くため。
 * 枠を動かすと、中のものも一緒に動く。動かした枠の中のものが moves に入っていても、枠から出さない。
 */
export function move(raw: RawCanvas, catalog: CardCatalog, moves: readonly Move[]): CanvasChange {
  const canvas = interpretCanvas(raw, catalog);
  const frames = new Set(
    moves.flatMap((m) => (frameById(canvas, m.id) === undefined ? [] : [m.id])),
  );
  const own = moves.filter((m) => {
    const frame = frameContaining(canvas, m.id);
    return frame === undefined || !frames.has(frame.id);
  });
  const moved = raiseAsDrawn(raw, catalog, own);
  const kindOf = new Map(raw.objects.map((o) => [o.id, o.kind]));
  return tidy(raw, catalog, {
    ...noChange,
    update: moved.flatMap(({ id, to, z }): ObjectPatch[] => {
      const kind = kindOf.get(id);
      switch (kind) {
        case undefined:
          return [];
        case "card":
          return [{ id, kind, position: to, z, pile: null, frame: null }];
        case "pile":
          return [
            { id, kind, position: to, z, frame: null },
            ...memberPositions(pileById(canvas, id)?.cards ?? [], to).map(({ card, position }) => ({
              id: card.id,
              kind: "card" as const,
              position,
            })),
          ];
        // 枠は枠に入らず、線とテキストは束にも枠にも入らない
        default:
          return [{ id, kind, position: to, z }];
      }
    }),
  });
}
