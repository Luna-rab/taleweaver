import type { InferResponseType } from "hono/client";

import type { CardId } from "@/domain/value-objects/card-id";
import { backend } from "@/infrastructure/http/backend";

export type Card = InferResponseType<(typeof backend.cards)[":id"]["$get"], 200>;
export type CardPage = InferResponseType<typeof backend.cards.$get, 200>;
export type Page = Pick<CardPage, "limit" | "offset">;

/** カードを 1 枚読む。取り下げたカードも返す。ないときは null。 */
export async function fetchCard(id: CardId): Promise<Card | null> {
  const res = await backend.cards[":id"].$get({ param: { id } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`カードを読めない: ${res.status}`);
  return res.json();
}

/** 取り下げていないカードを、表の面の名前の順に 1 ページ読む。 */
export async function fetchCards(page: Page): Promise<CardPage> {
  const res = await backend.cards.$get({
    query: { limit: String(page.limit), offset: String(page.offset) },
  });
  if (!res.ok) throw new Error(`カードを読めない: ${res.status}`);
  return res.json();
}
