import { afterEach, beforeEach, expect, test } from "vitest";

import { PostgresDocumentStore } from "../document-store.js";
import { type TestDatabase, createTestDatabase } from "./helpers/test-database.js";

let database: TestDatabase;
let store: PostgresDocumentStore;

beforeEach(async () => {
  database = await createTestDatabase();
  store = new PostgresDocumentStore(database.db);
});

afterEach(() => database.drop());

test("保存したことのないドキュメントは null を返す", async () => {
  expect(await store.fetch("board-1")).toBeNull();
});

test("保存したバイナリを、そのまま読める", async () => {
  await store.store("board-1", new Uint8Array([1, 2, 3]));

  expect(new Uint8Array((await store.fetch("board-1"))!)).toEqual(new Uint8Array([1, 2, 3]));
});

test("同じ名前で保存し直すと、前の値に上書きする", async () => {
  await store.store("board-1", new Uint8Array([1, 2, 3]));
  await store.store("board-1", new Uint8Array([4, 5]));
  await store.store("board-2", new Uint8Array([9]));

  expect(new Uint8Array((await store.fetch("board-1"))!)).toEqual(new Uint8Array([4, 5]));
  expect(new Uint8Array((await store.fetch("board-2"))!)).toEqual(new Uint8Array([9]));
});
