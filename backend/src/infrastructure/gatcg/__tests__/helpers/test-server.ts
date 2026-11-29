import { type IncomingMessage, type ServerResponse, createServer } from "node:http";
import type { AddressInfo } from "node:net";

export type TestServer = {
  readonly baseUrl: string;
  /** 届いたリクエストのパスとクエリ（例: `/cards/search?page=1&page_size=50`）。届いた順。 */
  readonly requests: readonly string[];
  readonly close: () => Promise<void>;
};

export function sendJson(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}

/** 取得元の代わりに、127.0.0.1 の空いたポートで応答を返すサーバーを立てる。 */
export async function startTestServer(
  handle: (request: IncomingMessage, response: ServerResponse, index: number) => void,
): Promise<TestServer> {
  const requests: string[] = [];
  const server = createServer((request, response) => {
    // テストが届いた順を読むための記録なので、push で溜める。
    requests.push(request.url ?? "");
    handle(request, response, requests.length - 1);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    requests,
    close: async () => {
      // 本文を止めた接続や keep-alive の接続が残ると close が終わらない。
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    },
  };
}
