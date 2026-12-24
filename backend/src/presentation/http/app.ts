import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";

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
    .onError((error, c) => {
      // 本文が JSON として読めないと、hono の validator は validate の hook より前に HTTPException を投げる。
      // ほかの失敗と同じ { error } の形にそろえる。それ以外の例外は投げ直し、サーバーに 500 で返させる。
      if (!(error instanceof HTTPException)) throw error;
      return c.json({ error: error.message }, error.status);
    })
    .route("/cards", cardRoutes(deps.catalog))
    .route("/editions", editionRoutes(deps.catalog))
    .route("/sets", setRoutes(deps.catalog))
    .route("/boards", boardRoutes(deps));
}

export type AppType = ReturnType<typeof createApp>;

// frontend が backend と同じ値の value object を型ごと使い、frontend だけの value object も同じ Brand で作るため。
// 型だけを公開する。値を作る関数まで公開すると、value object が Node の機能を import したときに frontend のビルドが壊れる。
export type { BoardId } from "../../domain/value-objects/board-id.js";
export type { CanvasId } from "../../domain/value-objects/canvas-id.js";
export type { CardCharacteristics } from "../../domain/value-objects/card-characteristics.js";
export type { CardEditionId } from "../../domain/value-objects/card-edition-id.js";
export type { CardId } from "../../domain/value-objects/card-id.js";
export type { Brand } from "../../domain/value-objects/utils/brand.js";
