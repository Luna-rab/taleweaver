import { loadConfig } from "./config.js";
import { connect } from "./infrastructure/db/client.js";
import { PostgresDocumentStore } from "./infrastructure/db/document-store.js";
import { createServer } from "./server.js";

const config = loadConfig();
const { db, close } = connect(config.DATABASE_URL);
const server = createServer({
  store: new PostgresDocumentStore(db),
  port: config.PORT,
  onDestroy: close,
});
await server.listen();
console.log("collab を起動した", { url: server.webSocketURL });
