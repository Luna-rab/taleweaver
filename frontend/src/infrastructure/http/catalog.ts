import type { InferResponseType } from "hono/client";

import type { CardId } from "@/domain/value-objects/card-id";
import { backend } from "@/infrastructure/http/backend";

export type Card = InferResponseType<(typeof backend.cards)[":id"]["$get"], 200>;
export type CardPage = InferResponseType<typeof backend.cards.$get, 200>;
export type Page = Pick<CardPage, "limit" | "offset">;
/** name を付けると、どちらかの面の名前が name に似ているカードだけを、似ている順に読む。 */
export type CardQuery = Page & { readonly name?: string };

/** カードを 1 枚読む。取り下げたカードも返す。ないときは null。 */
export async function fetchCard(id: CardId): Promise<Card | null> {
  const res = await backend.cards[":id"].$get({ param: { id } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`カードを読めない: ${res.status}`);
  return res.json();
}

/** 取り下げていないカードを 1 ページ読む。name がなければ表の面の名前の順に読む。 */
export async function fetchCards({ limit, offset, name }: CardQuery): Promise<CardPage> {
  const res = await backend.cards.$get({
    query: {
      limit: String(limit),
      offset: String(offset),
      ...(name === undefined ? {} : { name }),
    },
  });
  if (!res.ok) throw new Error(`カードを読めない: ${res.status}`);
  return res.json();
}
