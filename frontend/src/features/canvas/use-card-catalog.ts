import type { QueryClient } from "@tanstack/react-query";

import type { CardId } from "@/domain/value-objects/card-id";
import { toCardCatalog } from "@/features/canvas/adapters/catalog";
import type { CardCatalog } from "@/features/canvas/domain/catalog-card";
import type { RawCanvas } from "@/features/canvas/domain/raw/raw-canvas";
import { cachedCardsById, useCardsById } from "@/features/catalog/use-card";

/** キャンバスに置いたカードの id。 */
export const cardIdsOf = (raw: RawCanvas): CardId[] =>
  raw.objects.flatMap((o) => (o.kind === "card" ? [o.cardId] : []));

/**
 * キャンバスに置いたカードの、規則に使う情報を読む。読み込み中は描画を止めるので、呼ぶ側が Suspense で囲む。
 */
export function useCardCatalog(raw: RawCanvas | null): CardCatalog {
  return toCardCatalog(useCardsById(raw === null ? [] : cardIdsOf(raw)));
}

/** 描画の外で、読み終えたカードからカタログを作る。まだ読み終えていないカードがあれば null を返す。 */
export function cachedCardCatalog(client: QueryClient, raw: RawCanvas): CardCatalog | null {
  const cards = cachedCardsById(client, cardIdsOf(raw));
  return cards === null ? null : toCardCatalog(cards);
}
