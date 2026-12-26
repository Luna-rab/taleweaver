import type { CardPrint } from "@/domain/value-objects/card-print";
import type { CardSide } from "@/domain/value-objects/card-side";
import type { Card } from "@/infrastructure/http/catalog";

/** カードを、既定のエディションで見せるときの印刷。 */
export const defaultPrint = (card: Card): CardPrint => ({
  cardId: card.id,
  editionId: card.defaultEditionId,
});

/** side の面。片面のカードは、back でも表の面を返す。 */
export const faceOf = (card: Card, side: CardSide) => card[side] ?? card.front;

/**
 * editionId のエディションの、side の面の画像。片面のカードは、back でも表の画像を返す。
 * カードを読んだ後の同期で増えたエディションを、ほかの人が置くと、読んである editions には見つからず undefined になる。
 */
export function imageOf(card: Card, editionId: CardPrint["editionId"], side: CardSide) {
  const edition = card.editions.find((e) => e.id === editionId);
  return (edition?.[side] ?? edition?.front)?.image;
}
