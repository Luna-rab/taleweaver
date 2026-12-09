import { type CanvasObjectId, newCanvasObjectId } from "@/features/canvas/domain/canvas-object-id";
import {
  type Canvas,
  type CanvasItem,
  interpretCanvas,
} from "@/features/canvas/domain/canvas/canvas";
import {
  drawOrder,
  frameContaining,
  pileById,
  topLevelAmong,
} from "@/features/canvas/domain/canvas/queries";
import type { CardCatalog } from "@/features/canvas/domain/catalog-card";
import { raiseAsDrawn, tidy } from "@/features/canvas/domain/commands/shared";
import { memberPositions } from "@/features/canvas/domain/layout";
import {
  applyChange,
  type CanvasChange,
  combine,
  noChange,
} from "@/features/canvas/domain/raw/change";
import type { RawCanvas, RawCard, RawPile } from "@/features/canvas/domain/raw/raw-canvas";
import { raise } from "@/features/canvas/domain/raw/stack-order";

// 束を作る・増やす・減らす操作。
// 束には同じカード（同じ cardId）だけを入れる。束にするのは右クリックの「束にする」と、＋で増やすときだけで、
// ドラッグして重ねても束にはしない（move.ts の drop）。

/**
 * ids のうち、1 つの束にまとめるもの（束に入っていないカードと束）を、下から上へ描く順に並べたもの。
 * 2 つ以上あり、中のカードが全部同じカードのときだけ返す。それ以外は空。
 */
export function gatherable(canvas: Canvas, ids: readonly CanvasObjectId[]): CanvasItem[] {
  const items = topLevelAmong(canvas, ids);
  const cards = new Set(
    items.flatMap((i) => (i.kind === "pile" ? i.cards : [i])).map((c) => c.cardId),
  );
  return items.length > 1 && cards.size === 1 ? items : [];
}

/**
 * 選んだカードと束を 1 つの束にまとめる。いちばん下に描いているものの位置に、描いている上下の順で重ねる。
 * できた束は、ほかの置いたものと同じく、いちばん上に重なる。束を選んでいたら、中のカードを入れる。
 * まとめられるもの（gatherable）がなければ何もしない。
 */
export function gather(
  raw: RawCanvas,
  catalog: CardCatalog,
  ids: readonly CanvasObjectId[],
  newId: () => CanvasObjectId = newCanvasObjectId,
): CanvasChange {
  const [bottom, ...rest] = gatherable(interpretCanvas(raw, catalog), ids);
  if (bottom === undefined) return noChange;
  return join(
    raw,
    catalog,
    rest.map((i) => i.id),
    bottom,
    newId,
  );
}

/**
 * カードか束に、いちばん上のカードと同じカードを 1 枚足す。カードなら、そのカードの上に重ねて 2 枚の束にする。
 * 足したカードは、束のいちばん上に重なる。
 */
export function increase(
  raw: RawCanvas,
  catalog: CardCatalog,
  id: CanvasObjectId,
  newId: () => CanvasObjectId = newCanvasObjectId,
): CanvasChange {
  const item = topLevelAmong(interpretCanvas(raw, catalog), [id]).at(0);
  if (item === undefined) return noChange;
  const top = item.kind === "pile" ? item.cards.at(-1)! : item;
  // いちばん上のカードの写し。束に入れる位置と重なり順は join が決める
  const copy: RawCard = {
    id: newId(),
    kind: "card",
    cardId: top.cardId,
    position: top.position,
    z: 0,
    pile: null,
    frame: null,
  };
  const added = { ...noChange, add: [copy] };
  return combine(added, join(applyChange(raw, added), catalog, [copy.id], item, newId));
}

/**
 * 束からいちばん上のカードを 1 枚除く。2 枚の束なら、残った 1 枚は束のあった場所のカードに戻る（tidy）。
 * 束でなければ何もしない。1 枚のカードは減らさない。2 人が同時に＋を押すと 1 枚だけの束が残ることがあるが、
 * その束も最後の 1 枚は減らさない（消すときは消す操作を使う）。
 */
export function decrease(raw: RawCanvas, catalog: CardCatalog, id: CanvasObjectId): CanvasChange {
  const pile = pileById(interpretCanvas(raw, catalog), id);
  if (pile === undefined || pile.cards.length < 2) return noChange;
  return tidy(raw, catalog, { ...noChange, remove: [pile.cards.at(-1)!.id] });
}

/** joining のカードと束を、描いている上下の順のまま target の上に重ねて、1 つの束にする。 */
function join(
  raw: RawCanvas,
  catalog: CardCatalog,
  joining: readonly CanvasObjectId[],
  target: CanvasItem,
  newId: () => CanvasObjectId,
): CanvasChange {
  const canvas = interpretCanvas(raw, catalog);
  const ids = new Set(joining);
  const joiningItems = drawOrder(canvas).filter((i) => ids.has(i.id));
  const cards = joiningItems.flatMap((i) => (i.kind === "pile" ? i.cards : [i]));
  const raisedCards = raiseAsDrawn(raw, catalog, cards);

  // 相手が束なら、その束に入れる。カードなら、そのカードの位置に新しい束を作り、相手を下にする。
  // どちらも、束は置いたものとしていちばん上に重ねる。ただし相手が枠の中にいたら、枠の中の並びで相手のいた場所に
  // 残すよう、相手の z を引き継ぐ。枠の中の並ぶ順は z で決めるため
  const into =
    target.kind === "pile"
      ? { id: target.id, bottom: target.cards, isNew: false }
      : { id: newId(), bottom: [target], isNew: true };
  const frame = frameContaining(canvas, target.id)?.id ?? null;
  const stayingZ = raw.objects.find((o) => o.id === target.id)?.z ?? 0;
  const unraised: RawPile = {
    id: into.id,
    kind: "pile",
    position: target.position,
    z: stayingZ,
    frame,
  };
  const [pile] = frame === null ? raise([unraised], [...raw.objects, ...raisedCards]) : [unraised];
  const positions = memberPositions([...into.bottom, ...raisedCards], pile.position);
  const zOf = new Map(raisedCards.map((c) => [c.id, c.z]));

  return tidy(raw, catalog, {
    add: into.isNew ? [pile] : [],
    update: [
      ...(into.isNew ? [] : [{ id: pile.id, kind: "pile" as const, z: pile.z }]),
      // 束の中のカードは束の枠に従うが、束が消えたときに同じ枠に残るよう、カードにも書いておく
      ...positions.map(({ card, position }) => ({
        id: card.id,
        kind: "card" as const,
        position,
        pile: pile.id,
        frame,
        z: zOf.get(card.id),
      })),
    ],
    remove: joiningItems.flatMap((i) => (i.kind === "pile" ? [i.id] : [])),
  });
}
