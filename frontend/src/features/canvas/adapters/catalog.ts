import type { CardId } from "@/domain/value-objects/card-id";
import type { CardCatalog } from "@/features/canvas/domain/catalog-card";
import type { Card } from "@/infrastructure/http/catalog";

/** backend のカードから、キャンバスの規則に使う表の面の特性を取り出す。 */
export const toCardCatalog = (cards: ReadonlyMap<CardId, Card>): CardCatalog =>
  new Map([...cards].map(([id, card]) => [id, card.front.characteristics]));
