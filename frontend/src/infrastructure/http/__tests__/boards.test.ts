import { afterEach, expect, test, vi } from "vitest";

import { BoardId } from "@/domain/value-objects/board-id";
import { createBoard, deleteBoard, fetchBoard, renameBoard } from "@/infrastructure/http/boards";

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

test("fetchBoard は、id が UUID の形でなければ backend に聞かずに null を返す", async () => {
  const fetch = respond(200, BOARD);

  expect(await fetchBoard("not-a-uuid")).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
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
  ["名前が規則に合わない", 422],
  ["ほかの変更とぶつかった", 409],
  ["ボードがない", 404],
])("名前を変えて断られた（%s）ら、理由を error に入れて返す", async (error, status) => {
  respond(status, { error });

  expect(await renameBoard(ID, "名前")).toEqual({ ok: false, error });
});

test("消せたら ok を返す", async () => {
  respond(204);

  expect(await deleteBoard(ID)).toEqual({ ok: true, value: null });
});
