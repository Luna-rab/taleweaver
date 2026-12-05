import type { CardId } from "@/domain/value-objects/card-id";
import type { CardCatalog } from "@/features/canvas/domain/catalog-card";
import type { Card } from "@/infrastructure/http/catalog";

/** backend のカードから、キャンバスの規則に使う情報だけを取り出す。名前は表の面の名前。 */
export const toCardCatalog = (cards: ReadonlyMap<CardId, Card>): CardCatalog =>
  new Map([...cards].map(([id, card]) => [id, { name: card.front.characteristics.name }]));
