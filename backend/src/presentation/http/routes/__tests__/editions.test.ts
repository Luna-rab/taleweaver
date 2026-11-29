import { randomUUIDv7 } from "node:crypto";

import { describe, expect, it, vi } from "vitest";

import type { CardEditionView } from "../../../../application/queries/catalog-queries.js";
import { editionRoutes } from "../editions.js";

const EDITION = { id: randomUUIDv7() } as unknown as CardEditionView;

function setup(findEdition: () => Promise<CardEditionView | null> = async () => EDITION) {
  const catalog = { findEdition: vi.fn(findEdition) };
  return { routes: editionRoutes(catalog), catalog };
}

describe("GET /:id", () => {
  it("見つかれば 200 で返す", async () => {
    const { routes, catalog } = setup();
    const id = randomUUIDv7();

    const res = await routes.request(`/${id}`);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(EDITION);
    expect(catalog.findEdition).toHaveBeenCalledWith(id);
  });

  it("見つからなければ 404 を返す", async () => {
    const { routes } = setup(async () => null);

    const res = await routes.request(`/${randomUUIDv7()}`);

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: expect.any(String) });
  });

  it("id が UUID でなければ 400 にし、query を呼ばない", async () => {
    const { routes, catalog } = setup();

    const res = await routes.request("/not-a-uuid");

    expect(res.status).toBe(400);
    expect(catalog.findEdition).not.toHaveBeenCalled();
  });
});
