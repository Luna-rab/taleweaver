import { randomUUIDv7 } from "node:crypto";

import { describe, expect, it } from "vitest";

import type { CardSetView } from "../../../../application/queries/catalog-queries.js";
import { setRoutes } from "../sets.js";

const SETS = [{ id: randomUUIDv7() }] as unknown as CardSetView[];

describe("GET /", () => {
  it("すべてのセットを返す", async () => {
    const routes = setRoutes({ listSets: async () => SETS });

    const res = await routes.request("/");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(SETS);
  });
});
