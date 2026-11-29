import type { ServerResponse } from "node:http";

import { afterEach, describe, expect, it } from "vitest";

import { type TestServer, startTestServer } from "../../__tests__/helpers/test-server.js";
import { fetchAllCards } from "../client.js";

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}

describe("fetchAllCards", () => {
  let server: TestServer | undefined;

  afterEach(async () => {
    await server?.close();
    server = undefined;
  });

  it("has_more が false になるまでページを順に取得し、カードをページの順につなぐ", async () => {
    const pages = [
      { data: [{ uuid: "a" }, { uuid: "b" }], total_cards: 2, has_more: true },
      { data: [{ uuid: "c" }], total_cards: 3, has_more: false },
    ];
    server = await startTestServer((_, response, i) => sendJson(response, 200, pages[i]));

    const fetched = await fetchAllCards(server.baseUrl);

    expect(fetched).toEqual({
      cards: [{ uuid: "a" }, { uuid: "b" }, { uuid: "c" }],
      totalCards: 3,
    });
    expect(server.requests).toEqual([
      "/cards/search?page=1&page_size=50",
      "/cards/search?page=2&page_size=50",
    ]);
  });

  it("5xx が続けば 2 回まで取り直し、それでも失敗すれば例外を投げる", async () => {
    server = await startTestServer((_, response) => sendJson(response, 500, {}));

    await expect(fetchAllCards(server.baseUrl)).rejects.toThrow();
    expect(server.requests).toHaveLength(3);
  });

  it("5xx の後に取り直して成功すれば、続きのページも取得する", async () => {
    server = await startTestServer((_, response, i) =>
      i === 0
        ? sendJson(response, 500, {})
        : sendJson(response, 200, { data: [{ uuid: "a" }], total_cards: 1, has_more: false }),
    );

    await expect(fetchAllCards(server.baseUrl)).resolves.toEqual({
      cards: [{ uuid: "a" }],
      totalCards: 1,
    });
    expect(server.requests).toHaveLength(2);
  });

  it("ページの形が合わなければ、取り直さずに例外を投げる", async () => {
    server = await startTestServer((_, response) => sendJson(response, 200, { data: [] }));

    await expect(fetchAllCards(server.baseUrl)).rejects.toThrow();
    expect(server.requests).toHaveLength(1);
  });
});
