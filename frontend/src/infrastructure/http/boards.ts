import type { InferResponseType } from "hono/client";

import type { BoardId } from "@/domain/value-objects/board-id";
import type { CanvasId } from "@/domain/value-objects/canvas-id";
import { backend } from "@/infrastructure/http/backend";

export type Board = InferResponseType<(typeof backend.boards)[":id"]["$get"], 200>;
export type BoardPage = InferResponseType<typeof backend.boards.$get, 200>;
export type Page = Pick<BoardPage, "limit" | "offset">;

/**
 * 書き込みが断られた理由。backend が返す理由の文は日本語だけなので使わず、画面が理由ごとの文を選ぶ。
 * conflicted は、ほかの変更とぶつかったか、読んでいたボードが古くてもうできない操作だったとき。
 */
export type WriteError = "invalidName" | "conflicted" | "notFound";

/** 書き込みの結果。断られたときは error に理由を入れる。 */
export type WriteResult<T> = { ok: true; value: T } | { ok: false; error: WriteError };

/**
 * 通らなかった書き込みの応答を、断られた理由にする。断りでない失敗は、failure を付けて例外にする。
 * 422 の理由は操作で違う。名前を受け取る操作では名前、ほかの操作ではもうないキャンバスを指したことなど。
 */
function refused(
  status: number,
  unprocessable: "invalidName" | "conflicted",
  failure: string,
): { ok: false; error: WriteError } {
  switch (status) {
    case 422:
      return { ok: false, error: unprocessable };
    case 409:
      return { ok: false, error: "conflicted" };
    case 404:
      return { ok: false, error: "notFound" };
    default:
      throw new Error(`${failure}: ${status}`);
  }
}

/** ボードを作った時刻の新しい順に 1 ページ読む。 */
export async function fetchBoards(page: Page): Promise<BoardPage> {
  const res = await backend.boards.$get({
    query: { limit: String(page.limit), offset: String(page.offset) },
  });
  if (!res.ok) throw new Error(`ボードを読めない: ${res.status}`);
  return res.json();
}

/** ボードを 1 つ読む。ないときは null。 */
export async function fetchBoard(id: BoardId): Promise<Board | null> {
  const res = await backend.boards[":id"].$get({ param: { id } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`ボードを読めない: ${res.status}`);
  return res.json();
}

export async function createBoard(name: string): Promise<WriteResult<Board>> {
  const res = await backend.boards.$post({ json: { name } });
  if (res.status === 201) return { ok: true, value: await res.json() };
  return refused(res.status, "invalidName", "ボードを作れない");
}

export async function renameBoard(id: BoardId, name: string): Promise<WriteResult<Board>> {
  const res = await backend.boards[":id"].$patch({ param: { id }, json: { name } });
  if (res.status === 200) return { ok: true, value: await res.json() };
  return refused(res.status, "invalidName", "ボードの名前を変えられない");
}

const canvasApi = backend.boards[":id"].canvases;

/** キャンバスを足したときの結果。canvasId は足したキャンバスで、写したときは写し。 */
export type AddedCanvas = InferResponseType<typeof canvasApi.$post, 201>;

export async function addCanvas(id: BoardId): Promise<WriteResult<AddedCanvas>> {
  const res = await canvasApi.$post({ param: { id } });
  if (res.status === 201) return { ok: true, value: await res.json() };
  return refused(res.status, "conflicted", "キャンバスを足せない");
}

export async function renameCanvas(
  id: BoardId,
  canvasId: CanvasId,
  name: string,
): Promise<WriteResult<Board>> {
  const res = await canvasApi[":canvasId"].$patch({ param: { id, canvasId }, json: { name } });
  if (res.status === 200) return { ok: true, value: await res.json() };
  return refused(res.status, "invalidName", "キャンバスの名前を変えられない");
}

/** index は動かした後の並びでの位置（0 始まり）。 */
export async function moveCanvas(
  id: BoardId,
  canvasId: CanvasId,
  index: number,
): Promise<WriteResult<Board>> {
  const res = await canvasApi[":canvasId"].move.$post({ param: { id, canvasId }, json: { index } });
  if (res.status === 200) return { ok: true, value: await res.json() };
  return refused(res.status, "conflicted", "キャンバスを並べ替えられない");
}

/** 名前と並びの上の場所だけを作る（docs/board.md の「複製」）。 */
export async function duplicateCanvas(
  id: BoardId,
  canvasId: CanvasId,
): Promise<WriteResult<AddedCanvas>> {
  const res = await canvasApi[":canvasId"].duplicate.$post({ param: { id, canvasId } });
  if (res.status === 201) return { ok: true, value: await res.json() };
  return refused(res.status, "conflicted", "キャンバスを複製できない");
}

export async function deleteCanvas(id: BoardId, canvasId: CanvasId): Promise<WriteResult<Board>> {
  const res = await canvasApi[":canvasId"].$delete({ param: { id, canvasId } });
  if (res.status === 200) return { ok: true, value: await res.json() };
  return refused(res.status, "conflicted", "キャンバスを削除できない");
}

export async function deleteBoard(id: BoardId): Promise<WriteResult<null>> {
  const res = await backend.boards[":id"].$delete({ param: { id } });
  if (res.status === 204) return { ok: true, value: null };
  return refused(res.status, "conflicted", "ボードを消せない");
}
