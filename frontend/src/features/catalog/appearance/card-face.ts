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
