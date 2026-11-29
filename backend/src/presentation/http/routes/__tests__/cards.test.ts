import { randomUUIDv7 } from "node:crypto";

import { describe, expect, it, vi } from "vitest";

import type { CardView } from "../../../../application/queries/catalog-queries.js";
import { cardRoutes } from "../cards.js";

// 応答の中身は query が組み立てるので、ここでは受け取った値をそのまま JSON にすることだけを確かめる。
const CARD = { id: randomUUIDv7() } as unknown as CardView;

function setup(findCard: () => Promise<CardView | null> = async () => CARD) {
  const catalog = {
    listCards: vi.fn(async (page: { limit: number; offset: number }) => ({
      items: [CARD],
      total: 1,
      ...page,
    })),
    findCard: vi.fn(findCard),
  };
  return { routes: cardRoutes(catalog), catalog };
}

describe("GET /", () => {
  it("limit と offset を省けば 50 件目まで（offset 0）を返す", async () => {
    const { routes, catalog } = setup();

    const res = await routes.request("/");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ items: [CARD], total: 1, limit: 50, offset: 0 });
    expect(catalog.listCards).toHaveBeenCalledWith({ limit: 50, offset: 0 });
  });

  it.each([
    ["1", "0"],
    ["100", "2535"],
  ])("limit=%s と offset=%s を数にして渡す", async (limit, offset) => {
    const { routes, catalog } = setup();

    const res = await routes.request(`/?limit=${limit}&offset=${offset}`);

    expect(res.status).toBe(200);
    expect(catalog.listCards).toHaveBeenCalledWith({
      limit: Number(limit),
      offset: Number(offset),
    });
  });

  it.each(["limit=0", "limit=101", "limit=abc", "limit=1.5", "offset=-1"])(
    "%s は 400 にし、query を呼ばない",
    async (q) => {
      const { routes, catalog } = setup();

      const res = await routes.request(`/?${q}`);

      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: expect.any(String) });
      expect(catalog.listCards).not.toHaveBeenCalled();
    },
  );
});

describe("GET /:id", () => {
  it("見つかれば 200 で返す", async () => {
    const { routes, catalog } = setup();
    const id = randomUUIDv7();

    const res = await routes.request(`/${id}`);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(CARD);
    expect(catalog.findCard).toHaveBeenCalledWith(id);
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
    expect(catalog.findCard).not.toHaveBeenCalled();
  });
});
