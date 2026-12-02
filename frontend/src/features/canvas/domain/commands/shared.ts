import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import { interpretCanvas } from "@/features/canvas/domain/canvas/canvas";
import { drawOrder, pileById } from "@/features/canvas/domain/canvas/queries";
import { applyChange, type CanvasChange, combine } from "@/features/canvas/domain/raw/change";
import type { RawCanvas } from "@/features/canvas/domain/raw/raw-canvas";
import { raise } from "@/features/canvas/domain/raw/stack-order";

// どの操作も使う部品。置いたり動かしたりしたものは、いちばん上に重ねる（raiseAsDrawn）。
// 操作の後に 1 枚以下になった束は片付ける（tidy）。

/**
 * objects を、今描いている上下の順を保ったまま、いちばん上に重ねる。
 * 束の中のカードの z は束の中の順にしか使わず、束の外のものの z と比べられないので、描く順で並べ直す。
 */
export function raiseAsDrawn<O extends { readonly id: CanvasObjectId }>(
  raw: RawCanvas,
  objects: readonly O[],
): (O & { readonly z: number })[] {
  const order = new Map(drawOrder(interpretCanvas(raw)).map((i, index) => [i.id, index]));
  return raise(
    objects.map((o) => ({ ...o, z: order.get(o.id) ?? -1 })),
    raw.objects,
  );
}

/**
 * 変更の後に中のカードが 1 枚以下になる束を片付ける。1 枚なら束を解いてただのカードに戻し、0 枚なら束を消す。
 * 1 枚だけの束は、束にしている意味がないため。
 */
export function tidy(raw: RawCanvas, change: CanvasChange): CanvasChange {
  const after = applyChange(raw, change);
  const canvas = interpretCanvas(after);
  const lonely = after.objects.flatMap((o) => {
    if (o.kind !== "pile") return [];
    const cards = pileById(canvas, o.id)?.cards ?? [];
    return cards.length > 1 ? [] : [{ pile: o, member: cards.at(0) }];
  });
  return combine(change, {
    add: [],
    // 残った 1 枚は、束のあった位置と重なり順に置く
    update: lonely.flatMap(({ pile, member }) =>
      member === undefined
        ? []
        : [{ id: member.id, position: pile.position, z: pile.z, pile: null }],
    ),
    remove: lonely.map(({ pile }) => pile.id),
  });
}
