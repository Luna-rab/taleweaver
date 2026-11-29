import { Database } from "@hocuspocus/extension-database";
import { Server } from "@hocuspocus/server";

import type { DocumentStore } from "./document-store.js";

/**
 * Yjs の変更を WebSocket で中継し、store に保存するサーバーを作る。listen を呼ぶまで接続を受けない。
 * シグナルを受けると、保存を待っている変更を書き終えてから onDestroy を呼び、プロセスを終える。
 */
export function createServer({
  store,
  port,
  onDestroy,
}: {
  store: DocumentStore;
  port: number;
  onDestroy?: () => Promise<void>;
}): Server {
  return new Server({
    port,
    quiet: true,
    onDestroy,
    extensions: [
      new Database({
        fetch: ({ documentName }) => store.fetch(documentName),
        store: ({ documentName, state }) => store.store(documentName, state),
      }),
    ],
  });
}
