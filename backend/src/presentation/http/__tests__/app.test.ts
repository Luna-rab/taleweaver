import { randomUUIDv7 } from "node:crypto";

import { expect, it } from "vitest";

import type { AppDeps } from "../app.js";
import { createApp } from "../app.js";

// 各ルートの振る舞いは routes/__tests__ で確かめる。ここでは、/api/v1 の下のパスが各ルートに届くことだけを確かめる。
const ID = randomUUIDv7();
const page = async (p: { limit: number; offset: number }) => ({ items: [], total: 0, ...p });
const deps = {
  catalog: {
    listCards: page,
    findCard: async () => ({ found: "card" }),
    findEdition: async () => ({ found: "edition" }),
    listSets: async () => [{ found: "set" }],
  },
  boards: { listBoards: page, findBoard: async () => ({ found: "board" }) },
  boardCommands: {
    create: async () => ({ kind: "created" as const, board: { found: "board" } }),
    rename: async () => ({ kind: "renamed" as const, board: { found: "board" } }),
    remove: async () => ({ kind: "deleted" as const }),
  },
} as unknown as AppDeps;

it.each([
  ["/api/v1/cards", { items: [], total: 0, limit: 50, offset: 0 }],
  [`/api/v1/cards/${ID}`, { found: "card" }],
  [`/api/v1/editions/${ID}`, { found: "edition" }],
  ["/api/v1/sets", [{ found: "set" }]],
  ["/api/v1/boards", { items: [], total: 0, limit: 50, offset: 0 }],
  [`/api/v1/boards/${ID}`, { found: "board" }],
])("GET %s はそのルートに届く", async (path, body) => {
  const res = await createApp(deps).request(path);

  expect(res.status).toBe(200);
  expect(await res.json()).toEqual(body);
});

it("/api/v1 の外のパスは 404 にする", async () => {
  expect((await createApp(deps).request("/cards")).status).toBe(404);
});
