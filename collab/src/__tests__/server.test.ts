import { afterEach, beforeEach, expect, test } from "vitest";

import {
  type TestDatabase,
  createTestDatabase,
} from "../infrastructure/db/__tests__/helpers/test-database.js";
import { PostgresDocumentStore } from "../infrastructure/db/document-store.js";
import { createServer } from "../server.js";

let database: TestDatabase;

beforeEach(async () => {
  database = await createTestDatabase();
});

afterEach(() => database.drop());

test("書いた変更は、サーバーを止めて起動し直しても読める", async () => {
  const store = new PostgresDocumentStore(database.db);

  const first = createServer({ store, port: 0 });
  await first.listen();
  const writer = await first.hocuspocus.openDirectConnection("board-1");
  await writer.transact((doc) => doc.getMap("placements").set("p1", { x: 10, y: 20 }));
  await writer.disconnect();
  await first.destroy();

  const second = createServer({ store, port: 0 });
  await second.listen();
  const reader = await second.hocuspocus.openDirectConnection("board-1");
  expect(reader.document?.getMap("placements").get("p1")).toEqual({ x: 10, y: 20 });
  await reader.disconnect();
  await second.destroy();
});
