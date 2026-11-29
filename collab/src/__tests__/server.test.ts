import { randomUUID } from "node:crypto";

import { afterAll, expect, test } from "vitest";

import { connectTestDatabase } from "../infrastructure/db/__tests__/helpers/test-database.js";
import { PostgresDocumentStore } from "../infrastructure/db/document-store.js";
import { createServer } from "../server.js";

const { db, close } = connectTestDatabase();
const store = new PostgresDocumentStore(db);

afterAll(close);

test("書いた変更は、サーバーを止めて起動し直しても読める", async () => {
  const name = randomUUID();

  const first = createServer({ store, port: 0 });
  await first.listen();
  const writer = await first.hocuspocus.openDirectConnection(name);
  await writer.transact((doc) => doc.getMap("placements").set("p1", { x: 10, y: 20 }));
  await writer.disconnect();
  await first.destroy();

  const second = createServer({ store, port: 0 });
  await second.listen();
  const reader = await second.hocuspocus.openDirectConnection(name);
  expect(reader.document?.getMap("placements").get("p1")).toEqual({ x: 10, y: 20 });
  await reader.disconnect();
  await second.destroy();
});
