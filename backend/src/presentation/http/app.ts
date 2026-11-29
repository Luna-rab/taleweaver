import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";

import type { CatalogQueries } from "../../application/queries/catalog-queries.js";
import { CardEditionId } from "../../domain/value-objects/card-edition-id.js";
import { CardId } from "../../domain/value-objects/card-id.js";

export type AppDeps = { readonly catalog: CatalogQueries };

// zValidator の既定の失敗の応答は zod の結果をそのまま返すので、ほかのエラーと同じ { error } にそろえる。
const validate = <T extends "param" | "query", S extends z.ZodType>(target: T, schema: S) =>
  zValidator(target, schema, (result, c) => {
    if (!result.success) return c.json({ error: z.prettifyError(result.error) }, 400);
  });

const cardIdParam = z.object({ id: z.uuid().transform(CardId) });
const editionIdParam = z.object({ id: z.uuid().transform(CardEditionId) });

// クエリの値は文字列で届く。<string> を付けて、RPC のクライアントにも文字列で渡させる。
const pageQuery = z.object({
  limit: z.coerce.number<string>().int().min(1).max(100).default(50),
  offset: z.coerce.number<string>().int().min(0).default(0),
});

/**
 * API を組み立てる。RPC のクライアントが型を引けるよう、ルートはメソッドをつなげて書く
 * （https://hono.dev/docs/guides/rpc）。404 は c.notFound ではなく c.json で返し、応答の型に載せる。
 */
export function createApp({ catalog }: AppDeps) {
  return new Hono()
    .basePath("/api/v1")
    .get("/cards", validate("query", pageQuery), async (c) => {
      return c.json(await catalog.listCards(c.req.valid("query")), 200);
    })
    .get("/cards/:id", validate("param", cardIdParam), async (c) => {
      const card = await catalog.findCard(c.req.valid("param").id);
      return card === null ? c.json({ error: "カードがない" }, 404) : c.json(card, 200);
    })
    .get("/editions/:id", validate("param", editionIdParam), async (c) => {
      const edition = await catalog.findEdition(c.req.valid("param").id);
      return edition === null ? c.json({ error: "エディションがない" }, 404) : c.json(edition, 200);
    })
    .get("/sets", async (c) => {
      return c.json(await catalog.listSets(), 200);
    });
}

export type AppType = ReturnType<typeof createApp>;
