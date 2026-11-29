import { Hono } from "hono";

import type { CatalogQueries } from "../../../application/queries/catalog-queries.js";

export function setRoutes(catalog: Pick<CatalogQueries, "listSets">) {
  return new Hono().get("/", async (c) => {
    return c.json(await catalog.listSets(), 200);
  });
}
