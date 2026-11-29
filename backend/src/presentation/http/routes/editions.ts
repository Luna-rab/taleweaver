import { Hono } from "hono";
import { z } from "zod";

import type { CatalogQueries } from "../../../application/queries/catalog-queries.js";
import { CardEditionId } from "../../../domain/value-objects/card-edition-id.js";
import { validate } from "../validation.js";

const editionIdParam = z.object({ id: z.uuid().transform(CardEditionId) });

export function editionRoutes(catalog: Pick<CatalogQueries, "findEdition">) {
  return new Hono().get("/:id", validate("param", editionIdParam), async (c) => {
    const edition = await catalog.findEdition(c.req.valid("param").id);
    return edition === null ? c.json({ error: "エディションがない" }, 404) : c.json(edition, 200);
  });
}
