import { interpretCanvas } from "@/features/canvas/domain/canvas/canvas";
import type { CardCatalog } from "@/features/canvas/domain/catalog-card";
import {
  applyChange,
  type CanvasChange,
  combine,
  noChange,
} from "@/features/canvas/domain/raw/change";
import type { RawCanvas } from "@/features/canvas/domain/raw/raw-canvas";

/**
 * 変更に、枠の中のカードの位置を、枠の中に並べた位置に書き直す変更を足す。枠の中の並びが変わりうる操作は、
 * 書く前にこれを通す。枠が消えたのに中のカードが残ったとき（枠を消すのと同時に、ほかの人がその枠にカードを
 * 入れたとき）に、枠のあった場所に描くため。
 */
export function settle(raw: RawCanvas, catalog: CardCatalog, change: CanvasChange): CanvasChange {
  const after = applyChange(raw, change);
  const stored = new Map(after.objects.map((o) => [o.id, o.position]));
  return combine(change, {
    ...noChange,
    // 枠に入っていないカードは自分の position に描くので、違うのは枠の中のカードだけ
    update: interpretCanvas(after, catalog)
      .cards.filter(({ id, position }) => {
        const at = stored.get(id);
        return at?.x !== position.x || at.y !== position.y;
      })
      .map(({ id, kind, position }) => ({ id, kind, position })),
  });
}
