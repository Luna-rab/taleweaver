import { randomUUID } from "node:crypto";

import { afterAll, expect, onTestFinished, test } from "vitest";

import { connectTestDatabase } from "../infrastructure/db/__tests__/helpers/test-database.js";
import { PostgresDocumentStore } from "../infrastructure/db/document-store.js";
import { createServer } from "../server.js";

const { db, close } = connectTestDatabase();
const store = new PostgresDocumentStore(db);

afterAll(close);

/** サーバーを起動してドキュメントを開く。期待が外れてテストが途中で終わっても、閉じて止める。 */
async function open(name: string) {
  const server = createServer({ store, port: 0 });
  await server.listen();
  onTestFinished(() => server.destroy());
  const connection = await server.hocuspocus.openDirectConnection(name);
  // onTestFinished は登録と逆の順に呼ばれるので、止める前に閉じる。開いたままだと destroy が終わらない。
  onTestFinished(() => connection.disconnect());
  return { server, connection };
}

test("書いた変更は、サーバーを止めて起動し直しても読める", async () => {
  const name = randomUUID();

  const first = await open(name);
  await first.connection.transact((doc) => doc.getMap("placements").set("p1", { x: 10, y: 20 }));
  await first.connection.disconnect();
  await first.server.destroy();

  const second = await open(name);
  expect(second.connection.document?.getMap("placements").get("p1")).toEqual({ x: 10, y: 20 });
});
