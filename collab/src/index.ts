// コンテナの PID 1 として node を直接起動する。npm run を挟むと、docker stop の SIGTERM が node に届かないことがある。

import { loadConfig } from "./config.js";
import { connect } from "./infrastructure/db/client.js";
import { PostgresDocumentStore } from "./infrastructure/db/document-store.js";
import { createServer } from "./server.js";

const config = loadConfig();
const { db, close } = connect(config.DATABASE_URL);
const server = createServer({ store: new PostgresDocumentStore(db), port: config.PORT });
await server.listen();
console.log("collab を起動した", { url: server.webSocketURL });

// destroy は接続を切り、保存を待っている変更を書き終えてから戻る。その後で DB の接続を閉じる。
async function shutdown(signal: NodeJS.Signals): Promise<void> {
  console.log("止める", { signal });
  await server.destroy();
  await close();
  process.exit(0);
}
process.once("SIGTERM", (signal) => void shutdown(signal));
process.once("SIGINT", (signal) => void shutdown(signal));
