import { randomUUID } from "node:crypto";

import { afterAll, expect, test } from "vitest";

import { PostgresDocumentStore } from "../document-store.js";
import { connectTestDatabase } from "./helpers/test-database.js";

const { db, close } = connectTestDatabase();
const store = new PostgresDocumentStore(db);

afterAll(close);

test("保存したことのないドキュメントは null を返す", async () => {
  expect(await store.fetch(randomUUID())).toBeNull();
});

test("保存したバイナリを、そのまま読める", async () => {
  const name = randomUUID();
  await store.store(name, new Uint8Array([1, 2, 3]));

  expect(await store.fetch(name)).toEqual(new Uint8Array([1, 2, 3]));
});

test("同じ名前で保存し直すと、前の値に上書きする", async () => {
  const [a, b] = [randomUUID(), randomUUID()];
  await store.store(a, new Uint8Array([1, 2, 3]));
  await store.store(a, new Uint8Array([4, 5]));
  await store.store(b, new Uint8Array([9]));

  expect(await store.fetch(a)).toEqual(new Uint8Array([4, 5]));
  expect(await store.fetch(b)).toEqual(new Uint8Array([9]));
});
