import type { InferResponseType } from "hono/client";
import { z } from "zod";

import type { BoardId } from "@/domain/value-objects/board-id";
import { backend } from "@/infrastructure/http/backend";

export type Board = InferResponseType<(typeof backend.boards)[":id"]["$get"], 200>;
export type BoardPage = InferResponseType<typeof backend.boards.$get, 200>;
export type Page = Pick<BoardPage, "limit" | "offset">;

/** 書き込みの結果。名前が規則に合わない（422）、ほかの変更とぶつかった（409）、もうない（404）ときは error に理由を入れる。 */
export type WriteResult<T> = { ok: true; value: T } | { ok: false; error: string };

/** ボードを作った時刻の新しい順に 1 ページ読む。 */
export async function fetchBoards(page: Page): Promise<BoardPage> {
  const res = await backend.boards.$get({
    query: { limit: String(page.limit), offset: String(page.offset) },
  });
  if (!res.ok) throw new Error(`ボードを読めない: ${res.status}`);
  return res.json();
}

/**
 * ボードを 1 つ読む。ないときは null。id は URL から来るので UUID の形でないこともあり、そのときも聞かずに null を返す。
 * backend に送ると 400 になるが、hono の RPC の型は検証の失敗の応答を持たず、404 と同じに扱えないため。
 */
export async function fetchBoard(id: string): Promise<Board | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const res = await backend.boards[":id"].$get({ param: { id } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`ボードを読めない: ${res.status}`);
  return res.json();
}

export async function createBoard(name: string): Promise<WriteResult<Board>> {
  const res = await backend.boards.$post({ json: { name } });
  if (res.status === 201) return { ok: true, value: await res.json() };
  if (res.status === 422) return { ok: false, error: (await res.json()).error };
  throw new Error(`ボードを作れない: ${res.status}`);
}

export async function renameBoard(id: BoardId, name: string): Promise<WriteResult<Board>> {
  const res = await backend.boards[":id"].$patch({ param: { id }, json: { name } });
  if (res.status === 200) return { ok: true, value: await res.json() };
  if (res.status === 422 || res.status === 409 || res.status === 404) {
    return { ok: false, error: (await res.json()).error };
  }
  throw new Error(`ボードの名前を変えられない: ${res.status}`);
}

export async function deleteBoard(id: BoardId): Promise<WriteResult<null>> {
  const res = await backend.boards[":id"].$delete({ param: { id } });
  if (res.status === 204) return { ok: true, value: null };
  if (res.status === 422 || res.status === 409 || res.status === 404) {
    return { ok: false, error: (await res.json()).error };
  }
  throw new Error(`ボードを消せない: ${res.status}`);
}
