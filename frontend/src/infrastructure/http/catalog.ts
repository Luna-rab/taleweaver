import type { InferResponseType } from "hono/client";

import type { CardId } from "@/domain/value-objects/card-id";
import { backend } from "@/infrastructure/http/backend";
import type { CardFilterQuery, CardSort } from "@/infrastructure/http/card-filter";

export type Card = InferResponseType<(typeof backend.cards)[":id"]["$get"], 200>;
export type CardPage = InferResponseType<typeof backend.cards.$get, 200>;
export type Page = Pick<CardPage, "limit" | "offset">;
export type CardFilterOptions = InferResponseType<
  (typeof backend.cards)["filter-options"]["$get"],
  200
>;
export type CardSet = InferResponseType<typeof backend.sets.$get, 200>[number];

/**
 * filter を付けると、その条件をすべて満たすカードだけを読む（card-filter.ts の toFilterQuery で作る）。
 * sort の順に読む。省けば backend の既定の順になる。filter に名前を付けると、sort によらず似ている順に読む。
 */
export type CardQuery = Page & { readonly filter?: CardFilterQuery; readonly sort?: CardSort };

/** カードを 1 枚読む。取り下げたカードも返す。ないときは null。 */
export async function fetchCard(id: CardId): Promise<Card | null> {
  const res = await backend.cards[":id"].$get({ param: { id } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`カードを読めない: ${res.status}`);
  return res.json();
}

/** 取り下げていないカードを 1 ページ読む。 */
export async function fetchCards({ limit, offset, filter, sort }: CardQuery): Promise<CardPage> {
  const res = await backend.cards.$get({
    query: { ...filter, sort, limit: String(limit), offset: String(offset) },
  });
  if (!res.ok) throw new Error(`カードを読めない: ${res.status}`);
  return res.json();
}

/** 条件の選択肢に並べる subtype・イラストレーター・レアリティを読む。 */
export async function fetchCardFilterOptions(): Promise<CardFilterOptions> {
  const res = await backend.cards["filter-options"].$get();
  if (!res.ok) throw new Error(`条件の選択肢を読めない: ${res.status}`);
  return res.json();
}

/** セットをすべて読む。カードのないセットも含む。 */
export async function fetchSets(): Promise<readonly CardSet[]> {
  const res = await backend.sets.$get();
  if (!res.ok) throw new Error(`セットを読めない: ${res.status}`);
  return res.json();
}
