import { randomUUIDv7 } from "node:crypto";

import { expect, it } from "vitest";

import type { AppDeps } from "../app.js";
import { createApp } from "../app.js";

// 各ルートの振る舞いは routes/__tests__ で確かめる。ここでは、/api/v1 の下のパスが各ルートに届くことと、
// どのルートにも共通する失敗の応答を確かめる。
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

it("本文が JSON として読めなければ、ほかの失敗と同じ { error } の 400 を返す", async () => {
  const res = await createApp(deps).request("/api/v1/boards", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{name:",
  });

  expect(res.status).toBe(400);
  expect(await res.json()).toEqual({ error: expect.any(String) });
});

it("HTTPException でない例外は、応答にせず投げ直す", async () => {
  const failing = {
    ...deps,
    boards: {
      findBoard: async () => {
        throw new Error("DB の障害");
      },
    },
  } as unknown as AppDeps;

  await expect(createApp(failing).request(`/api/v1/boards/${ID}`)).rejects.toThrow("DB の障害");
});
