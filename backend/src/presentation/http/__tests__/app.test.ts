import { randomUUIDv7 } from "node:crypto";

import { describe, expect, it, vi } from "vitest";

import type {
  CardEditionView,
  CardSetView,
  CardView,
  CatalogQueries,
} from "../../../application/queries/catalog-queries.js";
import { createApp } from "../app.js";

// 応答の中身は query が組み立てるので、ここでは受け取った値をそのまま JSON にすることだけを確かめる。
const CARD = { id: randomUUIDv7() } as unknown as CardView;
const EDITION = { id: randomUUIDv7() } as unknown as CardEditionView;
const SETS = [{ id: randomUUIDv7() }] as unknown as CardSetView[];

function setup(overrides: Partial<CatalogQueries> = {}) {
  const catalog: CatalogQueries = {
    listCards: vi.fn(async (page) => ({ items: [CARD], total: 1, ...page })),
    findCard: vi.fn(async () => CARD),
    findEdition: vi.fn(async () => EDITION),
    listSets: vi.fn(async () => SETS),
    ...overrides,
  };
  return { app: createApp({ catalog }), catalog };
}

describe("GET /api/v1/cards", () => {
  it("limit と offset を省けば 50 件目まで（offset 0）を返す", async () => {
    const { app, catalog } = setup();

    const res = await app.request("/api/v1/cards");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ items: [CARD], total: 1, limit: 50, offset: 0 });
    expect(catalog.listCards).toHaveBeenCalledWith({ limit: 50, offset: 0 });
  });

  it.each([
    ["1", "0"],
    ["100", "2535"],
  ])("limit=%s と offset=%s を数にして渡す", async (limit, offset) => {
    const { app, catalog } = setup();

    const res = await app.request(`/api/v1/cards?limit=${limit}&offset=${offset}`);

    expect(res.status).toBe(200);
    expect(catalog.listCards).toHaveBeenCalledWith({
      limit: Number(limit),
      offset: Number(offset),
    });
  });

  it.each(["limit=0", "limit=101", "limit=abc", "limit=1.5", "offset=-1"])(
    "%s は 400 にし、query を呼ばない",
    async (q) => {
      const { app, catalog } = setup();

      const res = await app.request(`/api/v1/cards?${q}`);

      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: expect.any(String) });
      expect(catalog.listCards).not.toHaveBeenCalled();
    },
  );
});

describe.each([
  ["cards", "findCard", CARD],
  ["editions", "findEdition", EDITION],
] as const)("GET /api/v1/%s/:id", (path, method, found) => {
  it("見つかれば 200 で返す", async () => {
    const { app, catalog } = setup();
    const id = randomUUIDv7();

    const res = await app.request(`/api/v1/${path}/${id}`);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(found);
    expect(catalog[method]).toHaveBeenCalledWith(id);
  });

  it("見つからなければ 404 を返す", async () => {
    const { app } = setup({ [method]: async () => null });

    const res = await app.request(`/api/v1/${path}/${randomUUIDv7()}`);

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: expect.any(String) });
  });

  it("id が UUID でなければ 400 にし、query を呼ばない", async () => {
    const { app, catalog } = setup();

    const res = await app.request(`/api/v1/${path}/not-a-uuid`);

    expect(res.status).toBe(400);
    expect(catalog[method]).not.toHaveBeenCalled();
  });
});

describe("GET /api/v1/sets", () => {
  it("すべてのセットを返す", async () => {
    const { app } = setup();

    const res = await app.request("/api/v1/sets");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(SETS);
  });
});
