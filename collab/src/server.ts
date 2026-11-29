import { Database } from "@hocuspocus/extension-database";
import { Server } from "@hocuspocus/server";

import type { DocumentStore } from "./document-store.js";

/** Yjs の変更を WebSocket で中継し、store に保存するサーバーを作る。listen を呼ぶまで接続を受けない。 */
export function createServer({ store, port }: { store: DocumentStore; port: number }): Server {
  return new Server({
    port,
    quiet: true,
    // 既定ではシグナルを受けると保存を待って process.exit するので、DB の接続を閉じる機会がない。
    // 止める手順は index.ts が持つ。
    stopOnSignals: false,
    extensions: [
      new Database({
        fetch: ({ documentName }) => store.fetch(documentName),
        store: ({ documentName, state }) => store.store(documentName, state),
      }),
    ],
  });
}
