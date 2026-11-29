import { Hono } from "hono";

import type { CatalogQueries } from "../../application/queries/catalog-queries.js";
import { type BoardRoutesDeps, boardRoutes } from "./routes/boards.js";
import { cardRoutes } from "./routes/cards.js";
import { editionRoutes } from "./routes/editions.js";
import { setRoutes } from "./routes/sets.js";

export type AppDeps = BoardRoutesDeps & { readonly catalog: CatalogQueries };

/**
 * API を組み立てる。ルートは URL の最初の区切りごとに routes/ に置き、ここでは .route() でつなぐだけにする。
 * RPC のクライアントが型を引けるよう、.route() もつなげて書く（https://hono.dev/docs/guides/rpc）。
 */
export function createApp(deps: AppDeps) {
  return new Hono()
    .basePath("/api/v1")
    .route("/cards", cardRoutes(deps.catalog))
    .route("/editions", editionRoutes(deps.catalog))
    .route("/sets", setRoutes(deps.catalog))
    .route("/boards", boardRoutes(deps));
}

export type AppType = ReturnType<typeof createApp>;
