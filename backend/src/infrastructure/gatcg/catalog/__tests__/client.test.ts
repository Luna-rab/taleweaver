import type { ServerResponse } from "node:http";

import { afterEach, describe, expect, it, vi } from "vitest";

import { type TestServer, startTestServer } from "../../__tests__/helpers/test-server.js";
import { fetchAllCards } from "../client.js";

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}

/** 偽にするのは ky のタイマーだけ。ソケットの読み書きは本物のまま動かす。 */
function useFakeTimers(): void {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
}

describe("fetchAllCards", () => {
  let server: TestServer | undefined;

  afterEach(async () => {
    vi.useRealTimers();
    await server?.close();
    server = undefined;
  });

  /**
   * ky が取り直す前の待ち時間（既定で 300ms → 600ms）を、偽のタイマーで進める。取り直しのリクエストが
   * 届くまで 300ms ずつ進める。vi.waitFor は 1 秒の間に 50ms おきに確かめるので、1 回の取り直しで進めるのは
   * 6 秒まで。応答を待つ打ち切り（10 秒）には届かず、時間切れの取り直しと取り違えない。
   */
  async function elapseRetryWaits(retries: number): Promise<void> {
    for (const attempt of Array.from({ length: retries }, (_, i) => i + 2)) {
      await vi.waitFor(() => {
        vi.advanceTimersByTime(300);
        expect(server?.requests).toHaveLength(attempt);
      });
    }
  }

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
    useFakeTimers();

    const fetching = fetchAllCards(server.baseUrl);
    fetching.catch(() => undefined);
    await elapseRetryWaits(2);

    await expect(fetching).rejects.toThrow();
    expect(server.requests).toHaveLength(3);
  });

  it("5xx の後に取り直して成功すれば、続きのページも取得する", async () => {
    server = await startTestServer((_, response, i) =>
      i === 0
        ? sendJson(response, 500, {})
        : sendJson(response, 200, { data: [{ uuid: "a" }], total_cards: 1, has_more: false }),
    );
    useFakeTimers();

    const fetching = fetchAllCards(server.baseUrl);
    await elapseRetryWaits(1);

    await expect(fetching).resolves.toEqual({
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
