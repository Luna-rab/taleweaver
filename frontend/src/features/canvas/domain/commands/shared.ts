import type { CanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import { interpretCanvas } from "@/features/canvas/domain/canvas/canvas";
import { drawOrder, pileById, stackOrder } from "@/features/canvas/domain/canvas/queries";
import type { CardCatalog } from "@/features/canvas/domain/catalog-card";
import {
  applyChange,
  type CanvasChange,
  combine,
  noChange,
  type ObjectPatch,
} from "@/features/canvas/domain/raw/change";
import type { RawCanvas } from "@/features/canvas/domain/raw/raw-canvas";
import { raise } from "@/features/canvas/domain/raw/stack-order";

// どの操作も使う部品。置いたり動かしたりしたものは、いちばん上に重ねる（raiseAsDrawn）。
// 操作の後に 1 枚以下になった束を片付け、枠の中のものの位置を書き直す（tidy）。

/**
 * objects を、今描いている上下の順を保ったまま、いちばん上に重ねる。
 * 束の中のカードの z は束の中の順にしか使わず、束の外のものの z と比べられないので、描く順で並べ直す。
 * 線とテキストはカードより上に描くので、カードの後に並べる。
 */
export function raiseAsDrawn<O extends { readonly id: CanvasObjectId }>(
  raw: RawCanvas,
  catalog: CardCatalog,
  objects: readonly O[],
): (O & { readonly z: number })[] {
  const order = new Map(stackOrder(interpretCanvas(raw, catalog)).map((i, index) => [i.id, index]));
  return raise(
    objects.map((o) => ({ ...o, z: order.get(o.id) ?? -1 })),
    raw.objects,
  );
}

/**
 * 枠の中のものに、order の並びのまま、いちばん上に重なる z を振る。枠の中の並ぶ順は z で決めるため。
 */
export const restack = <I>(order: readonly I[], raw: RawCanvas) =>
  raise(
    order.map((item, index) => ({ item, z: index })),
    raw.objects,
  );

/**
 * 変更の後始末。どの操作も、書く前にこれを通す。
 * - 中のカードが 1 枚以下になる束を片付ける。1 枚なら束を解いてただのカードに戻し、0 枚なら束を消す。
 *   1 枚だけの束は、束にしている意味がないため。
 * - 枠の中のものの位置を、枠の中に並べた位置に書き直す。枠が消えたのに中のものが残ったとき
 *   （枠を消すのと同時に、ほかの人がその枠にカードを入れたとき）に、枠のあった場所に描くため。
 */
export function tidy(raw: RawCanvas, catalog: CardCatalog, change: CanvasChange): CanvasChange {
  const after = applyChange(raw, change);
  const canvas = interpretCanvas(after, catalog);
  const lonely = after.objects.flatMap((o) => {
    if (o.kind !== "pile") return [];
    const cards = pileById(canvas, o.id)?.cards ?? [];
    return cards.length > 1 ? [] : [{ pile: o, member: cards.at(0) }];
  });
  const untangled = combine(change, {
    add: [],
    // 残った 1 枚は、束のあった位置・重なり順・枠に置く。枠の中では、束のあった場所に並ぶ
    update: lonely.flatMap(({ pile, member }) =>
      member === undefined
        ? []
        : [
            {
              id: member.id,
              kind: "card" as const,
              position: pile.position,
              z: pile.z,
              pile: null,
              frame: pile.frame,
            },
          ],
    ),
    remove: lonely.map(({ pile }) => pile.id),
  });
  return combine(untangled, {
    ...noChange,
    update: settle(applyChange(raw, untangled), catalog),
  });
}

/** 枠の中のものと、その中の束のカードのうち、生の位置が並べた位置と違うものを書き直す。 */
function settle(raw: RawCanvas, catalog: CardCatalog): ObjectPatch[] {
  const canvas = interpretCanvas(raw, catalog);
  const framed = new Set(canvas.frames.flatMap((f) => f.members));
  const stored = new Map(raw.objects.map((o) => [o.id, o.position]));
  return drawOrder({ ...canvas, items: canvas.items.filter((i) => framed.has(i.id)) })
    .filter(({ id, position }) => {
      const at = stored.get(id);
      return at === undefined || at.x !== position.x || at.y !== position.y;
    })
    .map(({ id, kind, position }) => ({ id, kind, position }));
}
