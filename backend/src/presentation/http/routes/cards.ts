import { Hono } from "hono";
import { z } from "zod";

import type { CatalogQueries } from "../../../application/queries/catalog-queries.js";
import { CardId } from "../../../domain/value-objects/card-id.js";
import { pageQuery, validate } from "../validation.js";

const cardIdParam = z.object({ id: z.uuid().transform(CardId) });

// 前後の空白を除き、空なら name を付けなかったものとして全部のカードを返す。
// 上限は、似かたを計算する量を抑えるため。カードの名前は長くても 30 文字。
const cardListQuery = pageQuery.extend({
  name: z
    .string()
    .trim()
    .max(100)
    .transform((name) => (name === "" ? undefined : name))
    .optional(),
});

export function cardRoutes(catalog: Pick<CatalogQueries, "listCards" | "findCard">) {
  return new Hono()
    .get("/", validate("query", cardListQuery), async (c) => {
      return c.json(await catalog.listCards(c.req.valid("query")), 200);
    })
    .get("/:id", validate("param", cardIdParam), async (c) => {
      const card = await catalog.findCard(c.req.valid("param").id);
      return card === null ? c.json({ error: "カードがない" }, 404) : c.json(card, 200);
    });
}
