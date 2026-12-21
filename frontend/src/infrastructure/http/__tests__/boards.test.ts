import { afterEach, expect, test, vi } from "vitest";

import { BoardId } from "@/domain/value-objects/board-id";
import { CanvasId } from "@/domain/value-objects/canvas-id";
import {
  createBoard,
  deleteBoard,
  deleteCanvas,
  fetchBoard,
  renameBoard,
} from "@/infrastructure/http/boards";

const ID = BoardId("019a4000-0000-7000-8000-000000000001");
const BOARD = {
  id: ID,
  name: "名前",
  createdAt: "2026-11-30T00:00:00.000Z",
  updatedAt: "2026-11-30T00:00:00.000Z",
};

/** backend の代わりに、決めた応答を 1 つ返す。 */
function respond(status: number, body?: unknown) {
  const fetch = vi.fn(async () =>
    body === undefined ? new Response(null, { status }) : Response.json(body, { status }),
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

test("fetchBoard は、ボードがない 404 を null にする", async () => {
  respond(404, { error: "ボードがない" });

  expect(await fetchBoard(ID)).toBeNull();
});

test("書き込みが通れば、ok と返ってきたボードを返す", async () => {
  respond(201, BOARD);

  expect(await createBoard("名前")).toEqual({ ok: true, value: BOARD });
});

test.each([
  [422, "invalidName"],
  [409, "conflicted"],
  [404, "notFound"],
])("名前を変えて %i で断られたら、理由の %s を返す", async (status, error) => {
  respond(status, { error: "backend の理由" });

  expect(await renameBoard(ID, "名前")).toEqual({ ok: false, error });
});

test("名前を受け取らない操作の 422 は、読んでいたボードが古いとみなす", async () => {
  respond(422, { error: "ボードの最後のキャンバスは削除できない" });

  expect(await deleteCanvas(ID, CanvasId("019a4000-0000-7000-8000-000000000002"))).toEqual({
    ok: false,
    error: "conflicted",
  });
});

test("消せたら ok を返す", async () => {
  respond(204);

  expect(await deleteBoard(ID)).toEqual({ ok: true, value: null });
});
